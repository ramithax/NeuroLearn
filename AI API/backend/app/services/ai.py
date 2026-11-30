import json
from dataclasses import dataclass

import httpx
from fastapi import HTTPException, status

from app.config import Settings
from app.schemas import TaskType


SYSTEM_PROMPT = """You are NeuroLearn, a learning assistant for students and teachers.
Complete the requested learning task clearly, show reasoning where useful, and do not invent textbook citations.
When sources are supplied, use them as the primary evidence."""


@dataclass(frozen=True)
class AIResult:
    answer: str
    provider: str
    model: str


class AIService:
    def __init__(self, settings: Settings):
        self.settings = settings

    def select_provider(self, task_type: TaskType, requested_provider: str | None) -> str:
        if requested_provider:
            return requested_provider
        if task_type in (TaskType.complex, TaskType.model_paper):
            return self.settings.complex_provider
        if task_type is TaskType.marking:
            return self.settings.marking_provider
        return self.settings.fast_provider or self.settings.default_provider

    @staticmethod
    def _format_prompt_with_sources(
        question: str,
        sources: list[dict] | None,
        task_type: TaskType,
    ) -> str:
        if task_type is TaskType.model_paper:
            instructions = (
                "Create an exam-style model paper using only the supplied excerpts. "
                "Match the requested subject, topic focus, question count, and difficulty. "
                "Number every question, assign marks, and include a complete answer key and marking scheme after the paper. "
                "Cite each question's source title and page in brackets. Do not introduce facts absent from the excerpts. "
                "If the excerpts cannot support a question, omit it and state the limitation."
            )
        else:
            instructions = (
                "Explain concepts clearly, thoroughly, and step-by-step using the evidence above as the primary ground truth. "
                "Cite the relevant source title and page number when discussing specific principles or facts. "
                "Do not hallucinate or invent external textbook citations."
            )
        if not sources:
            return (
                f"{question}\n\n"
                f"Instructions: {instructions}"
            )
        context_blocks = []
        for s in sources:
            source_title = s.get("source_title") or "Curriculum Document"
            page = s.get("page")
            section = s.get("section") or "General Section"
            text = s.get("text", "")
            context_blocks.append(
                f"[Source: {source_title} | Page {page} | Section: {section}]\n{text}"
            )
        evidence = "\n\n".join(context_blocks)
        evidence_heading = (
            "Chunks extracted from the user-selected learning materials"
            if task_type is TaskType.model_paper
            else "Curriculum evidence from the indexed knowledge base"
        )
        request_heading = "Requested model paper" if task_type is TaskType.model_paper else "Student question / topic to explain"
        return (
            f"{evidence_heading}:\n"
            f"---------------------------------------------------\n"
            f"{evidence}\n"
            f"---------------------------------------------------\n\n"
            f"{request_heading}:\n{question}\n\n"
            f"Instructions:\n- {instructions}"
        )

    async def answer(
        self,
        question: str,
        task_type: TaskType,
        requested_provider: str | None = None,
        sources: list[dict] | None = None,
    ) -> AIResult:
        provider = self.select_provider(task_type, requested_provider)
        if provider == "mock":
            if task_type is TaskType.model_paper:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Model paper generation needs a configured hosted AI provider. Set COMPLEX_PROVIDER and its API key in the AI API environment.",
                )
            if sources:
                citations_text = ", ".join(
                    f"{s.get('source_title', 'Curriculum Source')} (p. {s.get('page', 1)})"
                    for s in sources[:3]
                )
                excerpts = "\n\n".join(
                    f"> {s.get('text', '').strip()[:240]}..." for s in sources[:2]
                )
                return AIResult(
                    answer=(
                        f"Explanation for '{question}' (grounded in curriculum sources: {citations_text}):\n\n"
                        f"{excerpts}\n\n"
                        f"Key concept summary: According to verified syllabus materials [{citations_text}], "
                        f"the core principles confirm the curriculum requirements for this topic."
                    ),
                    provider="mock",
                    model="setup-mode",
                )
            return AIResult(
                answer=(
                    "NeuroLearn is running in setup mode. Add a provider API key to use a hosted "
                    "model. Book search and source citations will be added in the ingestion step."
                ),
                provider="mock",
                model="setup-mode",
            )
        prompt = self._format_prompt_with_sources(question, sources, task_type)
        if provider == "openai":
            return await self._openai(prompt)
        if provider == "groq":
            return await self._chat_completions(
                provider="groq",
                endpoint="https://api.groq.com/openai/v1/chat/completions",
                api_key=self.settings.groq_api_key,
                model=self.settings.groq_model,
                question=prompt,
            )
        if provider == "openrouter":
            return await self._chat_completions(
                provider="openrouter",
                endpoint="https://openrouter.ai/api/v1/chat/completions",
                api_key=self.settings.openrouter_api_key,
                model=self.settings.openrouter_model,
                question=prompt,
            )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown AI provider.")

    async def complete_prompt(self, prompt: str, provider: str) -> AIResult:
        """Complete a raw prompt using the specified provider (for stateless practice agents)."""
        if provider == "mock":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Practice agents need a configured hosted AI provider.",
            )
        if provider == "openai":
            return await self._openai(prompt)
        if provider == "groq":
            return await self._chat_completions(
                provider="groq",
                endpoint="https://api.groq.com/openai/v1/chat/completions",
                api_key=self.settings.groq_api_key,
                model=self.settings.groq_model,
                question=prompt,
            )
        if provider == "openrouter":
            return await self._chat_completions(
                provider="openrouter",
                endpoint="https://openrouter.ai/api/v1/chat/completions",
                api_key=self.settings.openrouter_api_key,
                model=self.settings.openrouter_model,
                question=prompt,
            )
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unknown AI provider.")

    async def _openai(self, question: str) -> AIResult:
        self._require_key(self.settings.openai_api_key, "openai")
        base_url = self.settings.openai_base_url.rstrip("/")
        if self.settings.openai_api_mode == "chat_completions":
            return await self._chat_completions(
                provider="openai",
                endpoint=f"{base_url}/chat/completions",
                api_key=self.settings.openai_api_key,
                model=self.settings.openai_model,
                question=question,
            )
        payload = {
            "model": self.settings.openai_model,
            "instructions": SYSTEM_PROMPT,
            "input": question,
        }
        response = await self._post(
            f"{base_url}/responses",
            self.settings.openai_api_key,
            payload,
        )
        answer = response.get("output_text")
        if not answer:
            answer = "\n".join(
                content["text"]
                for item in response.get("output", [])
                if item.get("type") == "message"
                for content in item.get("content", [])
                if content.get("type") == "output_text" and isinstance(content.get("text"), str)
            )
        if not answer:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="OpenAI returned no text response.",
            )
        return AIResult(answer=answer, provider="openai", model=self.settings.openai_model)

    async def _chat_completions(
        self,
        provider: str,
        endpoint: str,
        api_key: str | None,
        model: str,
        question: str,
    ) -> AIResult:
        self._require_key(api_key, provider)
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": question},
            ],
        }
        response = await self._post(endpoint, api_key, payload)
        try:
            answer = response["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as error:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"{provider.title()} returned an unreadable response.",
            ) from error
        return AIResult(answer=answer, provider=provider, model=model)

    async def _post(self, endpoint: str, api_key: str | None, payload: dict) -> dict:
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    endpoint,
                    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                    content=json.dumps(payload),
                )
                response.raise_for_status()
                return response.json()
        except httpx.HTTPStatusError as error:
            if error.response.status_code == status.HTTP_429_TOO_MANY_REQUESTS:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=(
                        "AI provider rate limit or account quota reached. Wait before retrying, "
                        "choose another provider, or add provider credits."
                    ),
                ) from error
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"AI provider rejected the request: {error.response.status_code}.",
            ) from error
        except httpx.HTTPError as error:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Configured AI provider is unavailable. Verify its endpoint is running and try again.",
            ) from error

    @staticmethod
    def _require_key(api_key: str | None, provider: str) -> None:
        if not api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"{provider.title()} is not configured. Add its API key to .env.",
            )

    def provider_status(self) -> list[dict[str, str | bool]]:
        return [
            {"provider": "mock", "configured": True, "model": "setup-mode"},
            {"provider": "openai", "configured": bool(self.settings.openai_api_key), "model": self.settings.openai_model},
            {"provider": "groq", "configured": bool(self.settings.groq_api_key), "model": self.settings.groq_model},
            {
                "provider": "openrouter",
                "configured": bool(self.settings.openrouter_api_key),
                "model": self.settings.openrouter_model,
            },
        ]
