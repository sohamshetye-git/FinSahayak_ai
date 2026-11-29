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

    def explain_stress_test(
        self,
        stress_result: Dict[str, Any]
    ) -> Dict[str, str]:
        """
        AI Explanation for Financial Stress Test & Resilience Engine.
        AI receives ONLY validated, deterministically calculated numbers from Python.
        Never hallucinates arithmetic, approval, or guarantees.
        Provides grounded explanation with graceful fallback if Gemini is offline.
        """
        baseline = stress_result.get("baseline", {})
        scenario = stress_result.get("scenario", {})
        comparison = scenario.get("comparison_with_baseline", {})
        health_b = baseline.get("health", {})
        health_s = scenario.get("health", {})

        b_income = baseline.get("monthly_net_income", 0)
        b_emi = baseline.get("proposed_emi", 0)
        b_dti = baseline.get("dti_percentage", 0)
        b_surplus = baseline.get("monthly_surplus", 0)
        
        s_income = scenario.get("monthly_net_income", 0)
        s_dti = scenario.get("dti_percentage", 0)
        s_surplus = scenario.get("monthly_surplus", 0)
        s_desc = scenario.get("scenario_description", "Stress Scenario")

        # Grounded Deterministic Fallback Template
        fallback_text = (
            f"Your proposed loan requires a monthly EMI of ₹{int(b_emi):,}, representing {b_dti}% of your total net monthly income (₹{int(b_income):,}). "
            f"Under your baseline situation, you retain a monthly cash surplus of ₹{int(b_surplus):,} (Health Status: {health_b.get('label', 'Moderate')}).\n\n"
            f"Under the simulated stress event ({s_desc}), your monthly income changes to ₹{int(s_income):,} and your monthly buffer shifts to ₹{int(s_surplus):,} (a net change of ₹{int(comparison.get('surplus_change', 0)):,}), "
            f"and your Debt-to-Income burden reaches {s_dti}% (Health Status: {health_s.get('label', 'Stressed')}).\n\n"
            f"Key Takeaway: {health_s.get('reason', '')} To enhance resilience against unexpected shocks, explore a safer loan plan with reduced principal or extended tenure."
        )

        if not self.api_key:
            return {
                "explanation": fallback_text,
                "provider": "deterministic_fallback"
            }

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_name}:generateContent?key={self.api_key}"
        
        prompt = f"""
        You are FinSahayak's Senior Financial Resilience Architect.
        Analyze and explain these deterministically calculated financial stress test results to the user.
        
        CRITICAL RULES:
        1. DO NOT invent or recalculate any numbers. Use ONLY the exact figures provided below.
        2. DO NOT promise bank approval or loan underwriting.
        3. Explain:
           - Why the current loan is affordable or risky.
           - Which financial metric causes concern (e.g. DTI or surplus contraction).
           - What happens under the selected stress scenario.
           - Concrete actions the user should consider (e.g. tenure extension, down payment increase).
        
        FINANCIAL DATA:
        - Baseline Monthly Income: ₹{int(b_income):,}
        - Proposed EMI: ₹{int(b_emi):,}
        - Baseline DTI: {b_dti}%
        - Baseline Monthly Surplus: ₹{int(b_surplus):,}
        - Baseline Health: {health_b.get('label')}
        
        - Stress Scenario: {s_desc}
        - Scenario Monthly Income: ₹{int(s_income):,}
        - Scenario DTI: {s_dti}%
        - Scenario Monthly Surplus: ₹{int(s_surplus):,}
        - Scenario Health: {health_s.get('label')}
        - Surplus Change: ₹{int(comparison.get('surplus_change', 0)):,}
        
        Write a concise, professional 2-to-3 paragraph fintech resilience briefing.
        """

        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 600
            }
        }

        try:
            with httpx.Client(timeout=10.0) as client:
                res = client.post(url, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    ai_text = data['candidates'][0]['content']['parts'][0]['text'].strip()
                    return {
                        "explanation": ai_text,
                        "provider": "gemini_2_5"
                    }
                else:
                    logger.warning(f"Gemini API returned status {res.status_code}, using fallback.")
        except Exception as e:
            logger.warning(f"Gemini stress explanation error ({e}), using fallback.")

        return {
            "explanation": fallback_text,
            "provider": "deterministic_fallback"
        }

ai_coordinator = AIServiceCoordinator()
