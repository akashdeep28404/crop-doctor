from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import tensorflow as tf

IMAGE_SIZE = (224, 224)
SEED = 42


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Train CropDoctor AI disease classifier using MobileNetV2 transfer learning.",
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        required=True,
        help="Path to PlantVillage-style dataset directory (class subfolders).",
    )
    parser.add_argument("--epochs", type=int, default=8, help="Initial training epochs.")
    parser.add_argument(
        "--finetune-epochs",
        type=int,
        default=4,
        help="Fine-tuning epochs after unfreezing top layers.",
    )
    parser.add_argument("--batch-size", type=int, default=32, help="Batch size.")
    parser.add_argument(
        "--validation-split",
        type=float,
        default=0.2,
        help="Validation split ratio.",
    )
    parser.add_argument(
        "--learning-rate",
        type=float,
        default=1e-3,
        help="Initial learning rate.",
    )
    parser.add_argument(
        "--output-model",
        type=Path,
        default=Path("model/cropdoctor_mobilenetv2.keras"),
        help="Output path for trained model artifact.",
    )
    parser.add_argument(
        "--class-map-output",
        type=Path,
        default=Path("model/artifacts/class_names.json"),
        help="Output JSON path for class names.",
    )
    parser.add_argument(
        "--metrics-output",
        type=Path,
        default=Path("model/artifacts/evaluation_metrics.json"),
        help="Output JSON path for evaluation metrics and confusion matrix.",
    )
    return parser.parse_args()


def build_datasets(
    data_dir: Path,
    batch_size: int,
    validation_split: float,
) -> tuple[tf.data.Dataset, tf.data.Dataset, list[str]]:
    train_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        labels="inferred",
        label_mode="int",
        image_size=IMAGE_SIZE,
        batch_size=batch_size,
        validation_split=validation_split,
        subset="training",
        seed=SEED,
    )
    val_ds = tf.keras.utils.image_dataset_from_directory(
        data_dir,
        labels="inferred",
        label_mode="int",
        image_size=IMAGE_SIZE,
        batch_size=batch_size,
        validation_split=validation_split,
        subset="validation",
        seed=SEED,
    )

    class_names = list(train_ds.class_names)

    preprocess = tf.keras.applications.mobilenet_v2.preprocess_input
    autotune = tf.data.AUTOTUNE

    train_ds = train_ds.map(
        lambda x, y: (preprocess(tf.cast(x, tf.float32)), y),
        num_parallel_calls=autotune,
    ).prefetch(autotune)
    val_ds = val_ds.map(
        lambda x, y: (preprocess(tf.cast(x, tf.float32)), y),
        num_parallel_calls=autotune,
    ).prefetch(autotune)

    return train_ds, val_ds, class_names


def build_model(num_classes: int, learning_rate: float) -> tuple[tf.keras.Model, tf.keras.Model]:
    base_model = tf.keras.applications.MobileNetV2(
        input_shape=(IMAGE_SIZE[0], IMAGE_SIZE[1], 3),
        include_top=False,
        weights="imagenet",
    )
    base_model.trainable = False

    inputs = tf.keras.Input(shape=(IMAGE_SIZE[0], IMAGE_SIZE[1], 3))
    x = base_model(inputs, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.25)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)

    model = tf.keras.Model(inputs, outputs)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=learning_rate),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model, base_model


def train_model(args: argparse.Namespace) -> None:
    if not args.data_dir.exists():
        raise FileNotFoundError(f"Dataset directory not found: {args.data_dir}")

    output_model = args.output_model
    class_map_output = args.class_map_output
    output_model.parent.mkdir(parents=True, exist_ok=True)
    class_map_output.parent.mkdir(parents=True, exist_ok=True)

    train_ds, val_ds, class_names = build_datasets(
        data_dir=args.data_dir,
        batch_size=args.batch_size,
        validation_split=args.validation_split,
    )

    model, base_model = build_model(
        num_classes=len(class_names),
        learning_rate=args.learning_rate,
    )

    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_loss",
            patience=3,
            restore_best_weights=True,
        ),
        tf.keras.callbacks.ModelCheckpoint(
            filepath=output_model,
            monitor="val_accuracy",
            save_best_only=True,
        ),
    ]

    print("Starting feature-extractor training...")
    model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=args.epochs,
        callbacks=callbacks,
    )

    if args.finetune_epochs > 0:
        print("Starting fine-tuning stage...")
        base_model.trainable = True
        for layer in base_model.layers[:-30]:
            layer.trainable = False

        model.compile(
            optimizer=tf.keras.optimizers.Adam(learning_rate=args.learning_rate * 0.1),
            loss="sparse_categorical_crossentropy",
            metrics=["accuracy"],
        )
        model.fit(
            train_ds,
            validation_data=val_ds,
            epochs=args.finetune_epochs,
            callbacks=callbacks,
        )

    eval_loss, eval_accuracy = model.evaluate(val_ds, verbose=0)
    print(f"Validation accuracy: {eval_accuracy:.4f} | Validation loss: {eval_loss:.4f}")

    y_true: list[int] = []
    y_pred: list[int] = []
    for batch_x, batch_y in val_ds:
        probs = model.predict(batch_x, verbose=0)
        y_pred.extend(np.argmax(probs, axis=1).tolist())
        y_true.extend(batch_y.numpy().astype(int).tolist())

    cm = tf.math.confusion_matrix(
        y_true,
        y_pred,
        num_classes=len(class_names),
    ).numpy()
    cm_list = cm.astype(int).tolist()

    per_class: dict[str, dict[str, float]] = {}
    eps = 1e-8
    for i, name in enumerate(class_names):
        tp = float(cm[i, i])
        fp = float(cm[:, i].sum() - cm[i, i])
        fn = float(cm[i, :].sum() - cm[i, i])
        precision = tp / (tp + fp + eps)
        recall = tp / (tp + fn + eps)
        f1 = 2 * precision * recall / (precision + recall + eps)
        per_class[name] = {
            "precision": round(float(precision), 4),
            "recall": round(float(recall), 4),
            "f1": round(float(f1), 4),
        }

    precisions = [per_class[n]["precision"] for n in class_names]
    recalls = [per_class[n]["recall"] for n in class_names]
    f1s = [per_class[n]["f1"] for n in class_names]

    metrics_payload = {
        "model_name": "MobileNetV2 transfer learning",
        "accuracy": round(float(eval_accuracy), 4),
        "macro_precision": round(float(np.mean(precisions)), 4),
        "macro_recall": round(float(np.mean(recalls)), 4),
        "macro_f1": round(float(np.mean(f1s)), 4),
        "class_names": class_names,
        "per_class": per_class,
        "confusion_matrix": cm_list,
        "validation_loss": round(float(eval_loss), 4),
    }

    args.metrics_output.parent.mkdir(parents=True, exist_ok=True)
    with args.metrics_output.open("w", encoding="utf-8") as metrics_file:
        json.dump(metrics_payload, metrics_file, ensure_ascii=False, indent=2)

    model.save(output_model)
    with class_map_output.open("w", encoding="utf-8") as class_file:
        json.dump(class_names, class_file, ensure_ascii=False, indent=2)

    print(f"Saved trained model to: {output_model}")
    print(f"Saved class map to: {class_map_output}")
    print(f"Saved evaluation metrics to: {args.metrics_output}")


if __name__ == "__main__":
    train_model(parse_arguments())
