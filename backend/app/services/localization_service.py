from __future__ import annotations

from typing import Any

SUPPORTED_LANGUAGES = {
    "en": "English",
    "hi": "Hindi",
    "pa": "Punjabi",
}

UI_TEXT = {
    "en": {
        "title": "Disease Detection Result",
        "crop": "Crop Name",
        "disease": "Detected Disease",
        "confidence": "Confidence",
        "treatment": "Treatment",
        "pesticide": "Pesticide Recommendation",
        "prevention": "Prevention Tips",
    },
    "hi": {
        "title": "रोग पहचान परिणाम",
        "crop": "फसल का नाम",
        "disease": "पहचाना गया रोग",
        "confidence": "विश्वास स्तर",
        "treatment": "उपचार",
        "pesticide": "कीटनाशी सिफारिश",
        "prevention": "रोकथाम के सुझाव",
    },
    "pa": {
        "title": "ਰੋਗ ਪਹਿਚਾਣ ਨਤੀਜਾ",
        "crop": "ਫਸਲ ਦਾ ਨਾਮ",
        "disease": "ਪਛਾਣਿਆ ਰੋਗ",
        "confidence": "ਭਰੋਸੇਯੋਗਤਾ",
        "treatment": "ਇਲਾਜ",
        "pesticide": "ਕੀਟਨਾਸ਼ਕ ਸਿਫਾਰਸ਼",
        "prevention": "ਬਚਾਅ ਸੁਝਾਅ",
    },
}

CROP_TRANSLATIONS = {
    "Tomato": {"hi": "टमाटर", "pa": "ਟਮਾਟਰ"},
    "Potato": {"hi": "आलू", "pa": "ਆਲੂ"},
    "Unknown": {"hi": "अज्ञात", "pa": "ਅਣਜਾਣ"},
}

DISEASE_TRANSLATIONS = {
    "Early Blight": {"hi": "अर्ली ब्लाइट", "pa": "ਅਰਲੀ ਬਲਾਈਟ"},
    "Late Blight": {"hi": "लेट ब्लाइट", "pa": "ਲੇਟ ਬਲਾਈਟ"},
    "Leaf Mold": {"hi": "लीफ मोल्ड", "pa": "ਲੀਫ ਮੋਲਡ"},
    "Bacterial Spot": {"hi": "बैक्टीरियल स्पॉट", "pa": "ਬੈਕਟੀਰੀਅਲ ਸਪੌਟ"},
    "Healthy": {"hi": "स्वस्थ", "pa": "ਤੰਦਰੁਸਤ"},
}


class LocalizationService:
    @staticmethod
    def _select_text(value: Any, language_code: str) -> str:
        if isinstance(value, dict):
            if language_code in value:
                return str(value[language_code])
            if "en" in value:
                return str(value["en"])
            return str(next(iter(value.values()), ""))
        return str(value)

    @staticmethod
    def _translate_name(value: str, language_code: str, dictionary: dict[str, dict[str, str]]) -> str:
        if language_code == "en":
            return value
        if value in dictionary and language_code in dictionary[value]:
            return dictionary[value][language_code]
        return value

    def build_localized_payload(
        self,
        crop_name: str,
        disease_name: str,
        confidence: float,
        recommendation: dict[str, Any],
    ) -> dict[str, dict[str, str]]:
        confidence_percentage = f"{confidence * 100:.2f}%"
        localized_payload: dict[str, dict[str, str]] = {}

        for lang_code in SUPPORTED_LANGUAGES:
            ui = UI_TEXT[lang_code]
            crop_text = self._translate_name(crop_name, lang_code, CROP_TRANSLATIONS)
            disease_text = self._translate_name(
                disease_name,
                lang_code,
                DISEASE_TRANSLATIONS,
            )

            treatment_text = self._select_text(recommendation.get("treatment", ""), lang_code)
            pesticide_text = self._select_text(recommendation.get("pesticide", ""), lang_code)
            prevention_text = self._select_text(recommendation.get("prevention", ""), lang_code)

            tts_text = (
                f"{ui['crop']}: {crop_text}. "
                f"{ui['disease']}: {disease_text}. "
                f"{ui['confidence']}: {confidence_percentage}. "
                f"{ui['treatment']}: {treatment_text}. "
                f"{ui['prevention']}: {prevention_text}."
            )

            localized_payload[lang_code] = {
                "language": SUPPORTED_LANGUAGES[lang_code],
                "title": ui["title"],
                "crop_label": ui["crop"],
                "disease_label": ui["disease"],
                "confidence_label": ui["confidence"],
                "treatment_label": ui["treatment"],
                "pesticide_label": ui["pesticide"],
                "prevention_label": ui["prevention"],
                "crop_name": crop_text,
                "disease_name": disease_text,
                "confidence": confidence_percentage,
                "treatment": treatment_text,
                "pesticide": pesticide_text,
                "prevention": prevention_text,
                "tts_text": tts_text,
            }

        return localized_payload
