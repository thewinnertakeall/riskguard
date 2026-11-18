class PreferencePolicy:
    """Reglas puras (sin I/O) para actualizar preferencias."""

    ACTION_WEIGHTS = {
        "view": 0.5,
        "click": 1.0,
        "save": 2.0,
        "like": 3.0,
        "ignore": -0.5,
        "dislike": -3.0,
        "hide": -4.0,
    }
    DECAY = 0.9
    LIKE_THRESHOLD = 2.0
    DISLIKE_THRESHOLD = -2.0

    def is_valid_action(self, action):
        return action in self.ACTION_WEIGHTS

    def update_score(self, current, action):
        return round(current * self.DECAY + self.ACTION_WEIGHTS[action], 4)

    def classify(self, score):
        if score >= self.LIKE_THRESHOLD:
            return "like"
        if score <= self.DISLIKE_THRESHOLD:
            return "dislike"
        return "neutral"
