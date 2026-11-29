import json
import logging
import httpx
from typing import Dict, Any, Optional
from app.core.config import settings
from app.schemas.ai_schemas import (
    GoalInterpreterOutput, PathwayGeneratorOutput, JourneyCompilerOutput,
    DocumentExtractionOutput, AdaptiveReplanOutput
)
from app.services.ai.rule_fallback import RuleBasedFallbackService

logger = logging.getLogger(__name__)

class AIServiceCoordinator:
    """
    Coordinates Google Gemini 2.5 LLM reasoning via direct high-performance REST API
    with seamless, guaranteed deterministic fallback.
    Never hallucinates mathematical calculations.
    """

    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY
        self.model_name = settings.GEMINI_MODEL

    def interpret_goal(self, message: str) -> GoalInterpreterOutput:
        if not self.api_key:
            return RuleBasedFallbackService.interpret_goal(message)

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_name}:generateContent?key={self.api_key}"
        
        prompt = f"""
        You are FinSahayak's Goal Interpreter. Analyze the user's financial goal/issue.
        User message: "{message}"

        Return ONLY a valid JSON object matching this schema:
        {{
            "domain": "lending" | "insurance" | "fintech",
            "goal_type": "vehicle_purchase" | "claim_assistance" | "payment_dispute" | string,
            "goal_description": string,
            "target_amount": float or null,
            "savings": float or null,
            "monthly_income": float or null,
            "monthly_affordability": float or null,
            "existing_obligations": float or null,
            "timeline": string or null,
            "constraints": [string],
            "preferences": [string],
            "missing_information": [string],
            "confidence": float,
            "summary_explanation": string
        }}
        Do not use markdown formatting or backticks. Return raw JSON only.
        """

        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.1,
                "response_mime_type": "application/json"
            }
        }

        try:
            with httpx.Client(timeout=12.0) as client:
                res = client.post(url, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    raw_text = data['candidates'][0]['content']['parts'][0]['text']
                    clean_text = raw_text.strip().removeprefix("```json").removesuffix("```").strip()
                    parsed = json.loads(clean_text)
                    return GoalInterpreterOutput(**parsed)
                else:
                    logger.warning(f"Gemini API returned {res.status_code}: {res.text}. Using deterministic fallback.")
        except Exception as e:
            logger.warning(f"Gemini interpret_goal error ({e}), falling back gracefully.")

        return RuleBasedFallbackService.interpret_goal(message)

    def generate_pathways(self, domain: str, context: Dict[str, Any]) -> PathwayGeneratorOutput:
        # We always use the deterministic pathway service to ensure rigorous decimal EMI math calculations
        return RuleBasedFallbackService.generate_pathways(domain, context)

    def compile_journey(self, domain: str, pathway_title: str) -> JourneyCompilerOutput:
        return RuleBasedFallbackService.compile_journey(domain, pathway_title)

    def replan_journey(
        self,
        original_steps: list,
        old_affordability: float,
        new_affordability: float,
        context: Dict[str, Any]
    ) -> AdaptiveReplanOutput:
        return RuleBasedFallbackService.replan_journey(original_steps, old_affordability, new_affordability, context)

ai_coordinator = AIServiceCoordinator()
