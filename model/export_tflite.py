"""
Export the trained Keras model to TensorFlow Lite for on-device / offline inference.

Usage (from repository root, with TensorFlow installed):
    python model/export_tflite.py --model-path model/cropdoctor_mobilenetv2.keras

Optional quantization (smaller file, slight accuracy trade-off):
    python model/export_tflite.py --model-path model/cropdoctor_mobilenetv2.keras --quantize
"""

from __future__ import annotations

import argparse
from pathlib import Path

import tensorflow as tf


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Convert CropDoctor Keras model to TFLite.")
    parser.add_argument(
        "--model-path",
        type=Path,
        default=Path("model/cropdoctor_mobilenetv2.keras"),
        help="Input .keras model path.",
    )
    parser.add_argument(
        "--output-path",
        type=Path,
        default=Path("model/cropdoctor_mobilenetv2.tflite"),
        help="Output .tflite file path.",
    )
    parser.add_argument(
        "--quantize",
        action="store_true",
        help="Apply dynamic range quantization (smaller model).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    if not args.model_path.exists():
        raise FileNotFoundError(f"Model not found: {args.model_path}")

    model = tf.keras.models.load_model(args.model_path)
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations = [tf.lite.Optimize.DEFAULT] if args.quantize else []

    tflite_model = converter.convert()
    args.output_path.parent.mkdir(parents=True, exist_ok=True)
    args.output_path.write_bytes(tflite_model)
    print(f"Wrote TFLite model ({len(tflite_model) / 1024:.1f} KB) to {args.output_path}")


if __name__ == "__main__":
    main()
