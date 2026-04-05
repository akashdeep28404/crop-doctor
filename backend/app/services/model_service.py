from __future__ import annotations

import base64
import hashlib
import io
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

try:
    import tensorflow as tf
except Exception:  # pragma: no cover - fallback path for environments without TensorFlow
    tf = None

IMAGE_SIZE = (224, 224)
ROOT_DIR = Path(__file__).resolve().parents[3]
MODEL_PATH = ROOT_DIR / "model" / "cropdoctor_mobilenetv2.keras"
CLASS_NAMES_PATH = ROOT_DIR / "model" / "artifacts" / "class_names.json"

DEFAULT_CLASS_NAMES = [
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Bacterial_spot",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Tomato___Healthy",
    "Potato___Healthy",
]


@dataclass
class PredictionResult:
    crop_name: str
    disease_name: str
    class_label: str
    class_index: int
    confidence: float
    inference_mode: str


class ModelService:
    def __init__(self) -> None:
        self.class_names = self._load_class_names()
        self.model = self._load_model()

    @property
    def using_demo_mode(self) -> bool:
        return self.model is None

    def _load_class_names(self) -> list[str]:
        if CLASS_NAMES_PATH.exists():
            with CLASS_NAMES_PATH.open("r", encoding="utf-8") as file:
                data = json.load(file)
                if isinstance(data, list) and data:
                    return [str(item) for item in data]
        return DEFAULT_CLASS_NAMES

    def _load_model(self):
        if tf is None or not MODEL_PATH.exists():
            return None
        try:
            return tf.keras.models.load_model(MODEL_PATH)
        except Exception:
            return None

    @staticmethod
    def _decode_image(image_bytes: bytes) -> Image.Image:
        return Image.open(io.BytesIO(image_bytes)).convert("RGB").resize(IMAGE_SIZE)

    def _preprocess_image(self, image_bytes: bytes) -> np.ndarray:
        array = np.asarray(self._decode_image(image_bytes), dtype=np.float32)

        if self.model is not None and tf is not None:
            array = tf.keras.applications.mobilenet_v2.preprocess_input(array)
        else:
            array = array / 255.0

        return np.expand_dims(array, axis=0)

    @staticmethod
    def _split_class_label(class_label: str) -> tuple[str, str]:
        if "___" in class_label:
            crop_raw, disease_raw = class_label.split("___", 1)
        elif "__" in class_label:
            crop_raw, disease_raw = class_label.split("__", 1)
        elif "_" in class_label:
            crop_raw, disease_raw = class_label.split("_", 1)
        else:
            crop_raw, disease_raw = "Unknown", class_label

        crop_name = crop_raw.replace("_", " ").strip().title()
        disease_name = disease_raw.replace("_", " ").strip().title()
        return crop_name, disease_name

    def _demo_predict(self, image_bytes: bytes) -> tuple[int, str, float]:
        digest = hashlib.sha256(image_bytes).digest()
        index = digest[0] % len(self.class_names)
        confidence = 0.55 + (digest[1] / 255) * 0.35
        return index, self.class_names[index], round(confidence, 4)

    def predict(self, image_bytes: bytes) -> PredictionResult:
        if self.model is not None:
            image_array = self._preprocess_image(image_bytes)
            probabilities = self.model.predict(image_array, verbose=0)[0]
            index = int(np.argmax(probabilities))
            confidence = float(probabilities[index])
            label = (
                self.class_names[index]
                if index < len(self.class_names)
                else self.class_names[0]
            )
            inference_mode = "model"
        else:
            index, label, confidence = self._demo_predict(image_bytes)
            inference_mode = "demo"

        crop_name, disease_name = self._split_class_label(label)
        return PredictionResult(
            crop_name=crop_name,
            disease_name=disease_name,
            class_label=label,
            class_index=index,
            confidence=confidence,
            inference_mode=inference_mode,
        )

    def _find_last_conv_layer(self):
        if self.model is None or tf is None:
            return None

        candidate_layers: list[Any] = []
        for layer in self.model.layers:
            output_shape = getattr(layer, "output_shape", None)
            if isinstance(output_shape, tuple) and len(output_shape) == 4:
                candidate_layers.append(layer)
            if isinstance(layer, tf.keras.Model):
                for nested_layer in layer.layers:
                    nested_shape = getattr(nested_layer, "output_shape", None)
                    if isinstance(nested_shape, tuple) and len(nested_shape) == 4:
                        candidate_layers.append(nested_layer)

        return candidate_layers[-1] if candidate_layers else None

    @staticmethod
    def _normalize_heatmap(heatmap: np.ndarray) -> np.ndarray:
        min_value = float(np.min(heatmap))
        max_value = float(np.max(heatmap))
        if max_value - min_value < 1e-8:
            return np.zeros_like(heatmap, dtype=np.float32)
        return (heatmap - min_value) / (max_value - min_value)

    def _compute_gradcam_heatmap(self, image_array: np.ndarray, class_index: int) -> np.ndarray:
        if self.model is None or tf is None:
            raise ValueError("Model unavailable for Grad-CAM.")

        last_conv_layer = self._find_last_conv_layer()
        if last_conv_layer is None:
            raise ValueError("No convolutional layer found for Grad-CAM.")

        grad_model = tf.keras.models.Model(
            inputs=self.model.inputs,
            outputs=[last_conv_layer.output, self.model.output],
        )

        with tf.GradientTape() as tape:
            conv_output, predictions = grad_model(image_array)
            loss = predictions[:, class_index]

        gradients = tape.gradient(loss, conv_output)
        if gradients is None:
            raise ValueError("Unable to compute gradients for Grad-CAM.")

        pooled_gradients = tf.reduce_mean(gradients, axis=(0, 1, 2))
        conv_output = conv_output[0]
        heatmap = tf.reduce_sum(conv_output * pooled_gradients, axis=-1)
        heatmap = tf.maximum(heatmap, 0)

        denominator = tf.reduce_max(heatmap)
        if float(denominator) > 0:
            heatmap = heatmap / denominator

        heatmap_array = heatmap.numpy()
        if heatmap_array.shape != IMAGE_SIZE:
            heatmap_image = Image.fromarray((heatmap_array * 255).astype(np.uint8))
            heatmap_array = np.asarray(
                heatmap_image.resize(IMAGE_SIZE),
                dtype=np.float32,
            ) / 255.0

        return self._normalize_heatmap(heatmap_array)

    @staticmethod
    def _demo_heatmap(image_rgb: np.ndarray) -> np.ndarray:
        grayscale = np.mean(image_rgb.astype(np.float32), axis=-1)
        grad_x = np.abs(np.diff(grayscale, axis=1, append=grayscale[:, -1:]))
        grad_y = np.abs(np.diff(grayscale, axis=0, append=grayscale[-1:, :]))
        heatmap = grad_x + grad_y
        min_value = float(np.min(heatmap))
        max_value = float(np.max(heatmap))
        if max_value - min_value < 1e-8:
            return np.zeros_like(heatmap, dtype=np.float32)
        return (heatmap - min_value) / (max_value - min_value)

    @staticmethod
    def _overlay_heatmap(image_rgb: np.ndarray, heatmap: np.ndarray) -> np.ndarray:
        normalized_image = image_rgb.astype(np.float32) / 255.0

        red_channel = np.clip(heatmap * 1.8, 0.0, 1.0)
        green_channel = np.clip(1.4 - np.abs(heatmap - 0.5) * 2.8, 0.0, 1.0)
        blue_channel = np.clip((1.0 - heatmap) * 1.1, 0.0, 1.0)
        color_map = np.stack([red_channel, green_channel, blue_channel], axis=-1)

        overlay = np.clip((normalized_image * 0.62) + (color_map * 0.38), 0.0, 1.0)
        return (overlay * 255).astype(np.uint8)

    @staticmethod
    def _to_base64_data_url(image_array: np.ndarray) -> str:
        image = Image.fromarray(image_array)
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")
        encoded = base64.b64encode(buffer.getvalue()).decode("utf-8")
        return f"data:image/png;base64,{encoded}"

    def generate_gradcam_overlay(self, image_bytes: bytes, class_index: int) -> dict[str, str]:
        image_rgb = np.asarray(self._decode_image(image_bytes), dtype=np.uint8)

        try:
            if self.model is not None and tf is not None:
                image_array = self._preprocess_image(image_bytes)
                heatmap = self._compute_gradcam_heatmap(image_array, class_index)
                mode = "model"
            else:
                heatmap = self._demo_heatmap(image_rgb)
                mode = "demo"
        except Exception:
            heatmap = self._demo_heatmap(image_rgb)
            mode = "demo"

        overlay = self._overlay_heatmap(image_rgb, heatmap)
        return {
            "image": self._to_base64_data_url(overlay),
            "mode": mode,
        }
