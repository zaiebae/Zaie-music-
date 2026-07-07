"""Ear-training gamification helpers — XP, levels, belts, combos, streaks."""
import math

# XP awarded / deducted per question, by difficulty
XP_TABLE = {
    "easy":   {"correct": 5,  "wrong": -1},
    "medium": {"correct": 10, "wrong": -2},
    "hard":   {"correct": 20, "wrong": -3},
}

# Combo multipliers — must be sorted from HIGHEST threshold DOWN
COMBO_MULTIPLIERS = [(15, 4.0), (10, 3.0), (5, 2.0), (3, 1.5)]

# (min_level, belt name, hex color)
BELTS = [
    (1,  "White",  "#ffffff"),
    (3,  "Yellow", "#fbbf24"),
    (5,  "Orange", "#fb923c"),
    (7,  "Green",  "#10b981"),
    (10, "Blue",   "#3b82f6"),
    (14, "Purple", "#a855f7"),
    (18, "Brown",  "#a16207"),
    (22, "Black",  "#0a0a0a"),
]


def combo_multiplier(combo: int) -> float:
    for threshold, mult in COMBO_MULTIPLIERS:
        if combo >= threshold:
            return mult
    return 1.0


def level_from_xp(xp: int) -> int:
    """Quadratic curve: level N reached at (N-1)² * 50 XP.
    L1=0, L2=50, L3=200, L4=450, L5=800, L6=1250, L10=4050, L22=22050.
    """
    if xp < 50:
        return 1
    return int(math.sqrt(xp / 50)) + 1


def level_start_xp(level: int) -> int:
    if level <= 1:
        return 0
    return (level - 1) * (level - 1) * 50


def next_level_xp(level: int) -> int:
    return level * level * 50


def belt_from_level(level: int) -> dict:
    match = BELTS[0]
    for row in BELTS:
        if level >= row[0]:
            match = row
    return {"name": match[1], "color": match[2], "min_level": match[0]}


def xp_delta_for(difficulty: str, correct: bool, combo_after: int):
    """Return (delta, multiplier)."""
    base = XP_TABLE.get(difficulty, XP_TABLE["easy"])
    if correct:
        mult = combo_multiplier(combo_after)
        return int(base["correct"] * mult), mult
    return base["wrong"], 1.0
