import httpx
import logging
from typing import Optional, Dict, Any
from app.core.config import settings

logger = logging.getLogger(__name__)

class SarvamAIService:
    """
    Service for Indian language speech-to-text, text-to-speech, and translation
    using Sarvam AI's official endpoints (Bulbul TTS, Saaras STT).
    """

    def __init__(self):
        self.api_key = settings.SARVAM_API_KEY
        self.enabled = settings.SARVAM_ENABLED and bool(self.api_key)
        self.base_url = "https://api.sarvam.ai"

    def get_headers(self) -> Dict[str, str]:
        return {
            "api-subscription-key": self.api_key,
            "Content-Type": "application/json"
        }

    async def text_to_speech(
        self,
        text: str,
        target_language_code: str = "hi-IN",
        speaker: str = "meera"
    ) -> Optional[str]:
        """
        Synthesizes text to Indian voice speech using Sarvam AI Bulbul TTS.
        Returns base64 encoded audio string or None if failed.
        """
        if not self.enabled:
            return None

        # Truncate to reasonable length for speech audio
        speech_text = text[:500] if len(text) > 500 else text

        url = f"{self.base_url}/text-to-speech"
        # Sarvam Bulbul API v3 parameters
        valid_speaker = speaker if speaker in ["priya", "rohan", "kavya", "amit", "simran", "shreya", "aditya", "ritu"] else "priya"
        payload = {
            "inputs": [speech_text],
            "target_language_code": target_language_code,
            "speaker": valid_speaker,
            "pitch": 0,
            "pace": 1.0,
            "loudness": 1.5,
            "speech_sample_rate": 8000,
            "enable_preprocessing": True,
            "model": "bulbul:v3"
        }

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                res = await client.post(url, json=payload, headers=self.get_headers())
                if res.status_code == 200:
                    data = res.json()
                    audios = data.get("audios", [])
                    if audios:
                        return audios[0] # Base64 audio string
                else:
                    logger.warning(f"Sarvam TTS returned status {res.status_code}: {res.text}")
        except Exception as e:
            logger.error(f"Sarvam TTS error: {e}")

        return None

    async def translate_text(
        self,
        text: str,
        target_language_code: str = "hi-IN",
        source_language_code: str = "en-IN"
    ) -> str:
        """
        Translates text to Indian languages (Hindi, Marathi, etc.) using Sarvam Translate.
        """
        if not self.enabled:
            return text

        url = f"{self.base_url}/translate"
        payload = {
            "input": text,
            "source_language_code": source_language_code,
            "target_language_code": target_language_code,
            "speaker_gender": "Female",
            "mode": "formal",
            "model": "mayura:v1"
        }

        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                res = await client.post(url, json=payload, headers=self.get_headers())
                if res.status_code == 200:
                    data = res.json()
                    return data.get("translated_text", text)
                else:
                    logger.warning(f"Sarvam Translate returned {res.status_code}: {res.text}")
        except Exception as e:
            logger.error(f"Sarvam Translate error: {e}")

        return text

sarvam_service = SarvamAIService()
