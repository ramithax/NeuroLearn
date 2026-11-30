"""Very conservative, text-only conversational cues; never infer emotion from audio."""

_CUES = {
    "possible_frustration": ("this is frustrating", "i give up", "i can't do this", "i cannot do this", "nothing makes sense"),
    "possible_stress": ("i am stressed", "i'm stressed", "too much pressure", "overwhelmed", "i feel anxious"),
    "possible_low_motivation": ("i don't feel like studying", "i do not feel like studying", "no motivation", "i want to quit"),
    "possible_confidence": ("i understand now", "i got it", "that makes sense", "i can solve it"),
}


def text_support_hint(text: str) -> str | None:
    folded = text.casefold()
    for signal, phrases in _CUES.items():
        if any(phrase in folded for phrase in phrases):
            return signal
    return None
