from typing import List
from app.schemas.requirement_schemas import (
    RequirementEvidenceMatch, RequirementStatus, ReadinessStatus,
    NextBestActionOutput, ResponsePreflightOutput
)

class NextBestActionService:
    """
    Recommends exactly ONE primary action and optional secondary actions.
    Preserves completed requirements and guides user through the smallest next step.
    """

    @staticmethod
    def determine_next_action(matches: List[RequirementEvidenceMatch]) -> NextBestActionOutput:
        # Check for invalid documents first
        invalids = [m for m in matches if m.status == RequirementStatus.INVALID]
        if invalids:
            target = invalids[0]
            return NextBestActionOutput(
                primary_action=target.recommended_next_action,
                secondary_actions=[f"Review {m.requirement_name}" for m in invalids[1:]],
                reason=f"Document uploaded for '{target.requirement_name}' failed validation checks.",
                target_requirement_id=target.requirement_id
            )

        # Check for partially satisfied (e.g. 1 out of 5 statements missing)
        partials = [m for m in matches if m.status == RequirementStatus.PARTIALLY_SATISFIED]
        if partials:
            target = partials[0]
            return NextBestActionOutput(
                primary_action=target.recommended_next_action,
                secondary_actions=[],
                reason=f"Existing evidence for '{target.requirement_name}' is preserved. Only the missing segment is required.",
                target_requirement_id=target.requirement_id
            )

        # Check for completely missing requirements
        missings = [m for m in matches if m.status == RequirementStatus.MISSING]
        if missings:
            target = missings[0]
            return NextBestActionOutput(
                primary_action=target.recommended_next_action,
                secondary_actions=[m.recommended_next_action for m in missings[1:3]],
                reason=f"Requirement '{target.requirement_name}' is currently unresolved.",
                target_requirement_id=target.requirement_id
            )

        # Check for needs review
        reviews = [m for m in matches if m.status == RequirementStatus.NEEDS_REVIEW]
        if reviews:
            target = reviews[0]
            return NextBestActionOutput(
                primary_action=f"Review extracted fields for '{target.requirement_name}'.",
                secondary_actions=[],
                reason="AI extraction requires human-in-the-loop confirmation before submission.",
                target_requirement_id=target.requirement_id
            )

        # All satisfied!
        return NextBestActionOutput(
            primary_action="Your documents and requirements are complete. Review response preflight before submission.",
            secondary_actions=["Download readiness summary", "Submit application to provider"],
            reason="All provider requirements have been verified and validated.",
            target_requirement_id=None
        )

class ResponsePreflightService:
    """
    Evaluates submission readiness and produces a comprehensive preflight checklist.
    """

    @classmethod
    def run_preflight(
        cls,
        journey_id: str,
        journey_type: str,
        matches: List[RequirementEvidenceMatch]
    ) -> ResponsePreflightOutput:
        total = len(matches)
        completed = sum(1 for m in matches if m.status == RequirementStatus.SATISFIED)
        partial = sum(1 for m in matches if m.status == RequirementStatus.PARTIALLY_SATISFIED)
        missing = sum(1 for m in matches if m.status == RequirementStatus.MISSING)
        invalid = sum(1 for m in matches if m.status == RequirementStatus.INVALID)
        needs_review = sum(1 for m in matches if m.status == RequirementStatus.NEEDS_REVIEW)

        next_action = NextBestActionService.determine_next_action(matches)

        if completed == total and total > 0:
            readiness = ReadinessStatus.READY
            summary = "All requirements satisfied. Dossier is 100% verified and ready for formal submission."
            ev_status = "ALL_VERIFIED"
        elif invalid > 0 or needs_review > 0:
            readiness = ReadinessStatus.NEEDS_HUMAN_REVIEW
            summary = f"Submission paused: {invalid + needs_review} requirement(s) need human review or document re-upload."
            ev_status = "NEEDS_ATTENTION"
        else:
            readiness = ReadinessStatus.NOT_READY
            summary = f"Application in progress: {completed}/{total} requirements completed. {partial + missing} item(s) pending."
            ev_status = "PARTIAL_EVIDENCE"

        return ResponsePreflightOutput(
            journey_id=journey_id,
            journey_type=journey_type,
            total_requirements=total,
            completed_requirements=completed,
            partial_requirements=partial,
            missing_requirements=missing,
            invalid_requirements=invalid,
            needs_review_requirements=needs_review,
            evidence_verification_status=ev_status,
            readiness_status=readiness,
            summary_explanation=summary,
            next_best_action=next_action,
            requirement_matches=matches
        )
