"""Static music theory data: scales, chords, and progression patterns."""

NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
NOTE_ALIASES = {
    "Db": "C#", "Eb": "D#", "Gb": "F#", "Ab": "G#", "Bb": "A#",
}

def normalize_note(n: str) -> str:
    return NOTE_ALIASES.get(n, n)

def transpose(root: str, semitones: int) -> str:
    root = normalize_note(root)
    if root not in NOTES:
        return root
    idx = (NOTES.index(root) + semitones) % 12
    return NOTES[idx]

# Interval patterns (semitones from root)
SCALES = [
    {"id": "major", "name": "Major (Ionian)", "intervals": [0,2,4,5,7,9,11], "category": "Diatonic", "mood": "Bright, happy, resolved"},
    {"id": "natural_minor", "name": "Natural Minor (Aeolian)", "intervals": [0,2,3,5,7,8,10], "category": "Diatonic", "mood": "Sad, contemplative, dark"},
    {"id": "harmonic_minor", "name": "Harmonic Minor", "intervals": [0,2,3,5,7,8,11], "category": "Minor", "mood": "Exotic, tense, dramatic"},
    {"id": "melodic_minor", "name": "Melodic Minor (ascending)", "intervals": [0,2,3,5,7,9,11], "category": "Minor", "mood": "Jazzy, sophisticated"},
    {"id": "dorian", "name": "Dorian", "intervals": [0,2,3,5,7,9,10], "category": "Mode", "mood": "Minor with a lift, folk & jazz"},
    {"id": "phrygian", "name": "Phrygian", "intervals": [0,1,3,5,7,8,10], "category": "Mode", "mood": "Spanish, dark, mysterious"},
    {"id": "lydian", "name": "Lydian", "intervals": [0,2,4,6,7,9,11], "category": "Mode", "mood": "Dreamy, floating, cinematic"},
    {"id": "mixolydian", "name": "Mixolydian", "intervals": [0,2,4,5,7,9,10], "category": "Mode", "mood": "Bluesy, rock, unresolved major"},
    {"id": "locrian", "name": "Locrian", "intervals": [0,1,3,5,6,8,10], "category": "Mode", "mood": "Unstable, dissonant, rare"},
    {"id": "major_pentatonic", "name": "Major Pentatonic", "intervals": [0,2,4,7,9], "category": "Pentatonic", "mood": "Universal, sing-along"},
    {"id": "minor_pentatonic", "name": "Minor Pentatonic", "intervals": [0,3,5,7,10], "category": "Pentatonic", "mood": "Rock, blues staple"},
    {"id": "blues", "name": "Blues", "intervals": [0,3,5,6,7,10], "category": "Blues", "mood": "Soulful, gritty, expressive"},
    {"id": "chromatic", "name": "Chromatic", "intervals": [0,1,2,3,4,5,6,7,8,9,10,11], "category": "Chromatic", "mood": "All twelve tones"},
    {"id": "whole_tone", "name": "Whole Tone", "intervals": [0,2,4,6,8,10], "category": "Symmetric", "mood": "Impressionist, dreamy, unresolved"},
    {"id": "diminished", "name": "Diminished (WH)", "intervals": [0,2,3,5,6,8,9,11], "category": "Symmetric", "mood": "Tense, jazzy passing scale"},
]

CHORDS = [
    {"id": "maj", "name": "Major", "symbol": "", "intervals": [0,4,7], "quality": "Triad", "mood": "Resolved, bright"},
    {"id": "min", "name": "Minor", "symbol": "m", "intervals": [0,3,7], "quality": "Triad", "mood": "Melancholic"},
    {"id": "dim", "name": "Diminished", "symbol": "°", "intervals": [0,3,6], "quality": "Triad", "mood": "Tense, unstable"},
    {"id": "aug", "name": "Augmented", "symbol": "+", "intervals": [0,4,8], "quality": "Triad", "mood": "Suspended, otherworldly"},
    {"id": "sus2", "name": "Suspended 2", "symbol": "sus2", "intervals": [0,2,7], "quality": "Suspended", "mood": "Open, ambiguous"},
    {"id": "sus4", "name": "Suspended 4", "symbol": "sus4", "intervals": [0,5,7], "quality": "Suspended", "mood": "Pending resolution"},
    {"id": "maj7", "name": "Major 7", "symbol": "maj7", "intervals": [0,4,7,11], "quality": "Seventh", "mood": "Lush, dreamy, jazz"},
    {"id": "min7", "name": "Minor 7", "symbol": "m7", "intervals": [0,3,7,10], "quality": "Seventh", "mood": "Cool, smooth"},
    {"id": "dom7", "name": "Dominant 7", "symbol": "7", "intervals": [0,4,7,10], "quality": "Seventh", "mood": "Bluesy, wants to resolve"},
    {"id": "m7b5", "name": "Half-Diminished (m7♭5)", "symbol": "m7♭5", "intervals": [0,3,6,10], "quality": "Seventh", "mood": "Jazzy tension"},
    {"id": "dim7", "name": "Diminished 7", "symbol": "°7", "intervals": [0,3,6,9], "quality": "Seventh", "mood": "Dramatic, cinematic"},
    {"id": "min_maj7", "name": "Minor Major 7", "symbol": "mMaj7", "intervals": [0,3,7,11], "quality": "Seventh", "mood": "Noir, mysterious"},
    {"id": "add9", "name": "Add 9", "symbol": "add9", "intervals": [0,4,7,14], "quality": "Extended", "mood": "Sparkling, modern"},
    {"id": "maj9", "name": "Major 9", "symbol": "maj9", "intervals": [0,4,7,11,14], "quality": "Extended", "mood": "Lush jazz"},
    {"id": "min9", "name": "Minor 9", "symbol": "m9", "intervals": [0,3,7,10,14], "quality": "Extended", "mood": "Neo-soul, warm"},
    {"id": "dom9", "name": "Dominant 9", "symbol": "9", "intervals": [0,4,7,10,14], "quality": "Extended", "mood": "Funky, bluesy"},
]

PROGRESSIONS = [
    {"id": "pop_1_5_6_4", "name": "The Pop Progression", "roman": ["I","V","vi","IV"], "key": "C", "genre": "Pop", "example_songs": "Let It Be, Don't Stop Believin', countless pop hits", "description": "The most iconic progression in modern music."},
    {"id": "sad_6_4_1_5", "name": "Sensitive Female", "roman": ["vi","IV","I","V"], "key": "C", "genre": "Pop / Ballad", "example_songs": "Bittersweet Symphony", "description": "Same chords as I-V-vi-IV, starting on the minor to feel melancholic."},
    {"id": "50s_1_6_4_5", "name": "The 50s Doo-Wop", "roman": ["I","vi","IV","V"], "key": "C", "genre": "50s Pop / Doo-Wop", "example_songs": "Stand By Me, Every Breath You Take", "description": "Timeless, romantic, foundational."},
    {"id": "jazz_2_5_1", "name": "Jazz ii-V-I", "roman": ["ii7","V7","Imaj7"], "key": "C", "genre": "Jazz", "example_songs": "Autumn Leaves, Fly Me to the Moon", "description": "The essential jazz cadence. Learn this and half of jazz opens up."},
    {"id": "andalusian", "name": "Andalusian Cadence", "roman": ["i","VII","VI","V"], "key": "Am", "genre": "Flamenco / Rock", "example_songs": "Hit the Road Jack, Stray", "description": "Descending minor line with a dark Spanish flavor."},
    {"id": "canon", "name": "Pachelbel's Canon", "roman": ["I","V","vi","iii","IV","I","IV","V"], "key": "D", "genre": "Classical / Pop", "example_songs": "Canon in D, Basket Case", "description": "The most sampled classical progression ever."},
    {"id": "12_bar_blues", "name": "12-Bar Blues", "roman": ["I7","I7","I7","I7","IV7","IV7","I7","I7","V7","IV7","I7","V7"], "key": "C", "genre": "Blues", "example_songs": "Every blues song ever", "description": "The DNA of blues, rock, and R&B."},
    {"id": "minor_axis", "name": "Minor Axis", "roman": ["i","VI","III","VII"], "key": "Am", "genre": "Rock / Cinematic", "example_songs": "Numb, Zombie", "description": "Powerful, dark, and driving."},
    {"id": "royal_road", "name": "Royal Road (J-Pop)", "roman": ["IVmaj7","V7","iii7","vi"], "key": "C", "genre": "J-Pop / City Pop", "example_songs": "Countless anime openings", "description": "Bright, nostalgic, sophisticated."},
    {"id": "circle_of_fifths", "name": "Circle of Fifths", "roman": ["vi","ii","V","I"], "key": "C", "genre": "Jazz / Pop", "example_songs": "I Will Survive", "description": "Each root moves down a fifth — smooth voice leading."},
]


def scale_notes(root: str, intervals):
    return [transpose(root, i) for i in intervals]


def chord_notes(root: str, intervals):
    return [transpose(root, i) for i in intervals]


# --- Modal / theory reference ---
MODE_THEORY = {
    "major":            {"characteristic_chord": "Imaj7", "compatible_chord_ids": ["maj","maj7","add9","sus2","sus4","maj9"], "tip": "The parent scale of Western music. Every diatonic chord fits."},
    "natural_minor":    {"characteristic_chord": "i", "compatible_chord_ids": ["min","min7","min9","sus2","sus4","min_maj7"], "tip": "Home base for sadness and darkness. The bVII gives it a modal, folk feel."},
    "harmonic_minor":   {"characteristic_chord": "V7", "compatible_chord_ids": ["min","min_maj7","dim7","dom7","aug"], "tip": "The raised 7 creates a strong dominant V7 → i pull. Great for cinematic, tense sections."},
    "melodic_minor":    {"characteristic_chord": "im6", "compatible_chord_ids": ["min","min_maj7","maj7","dom7"], "tip": "Modern jazz vocabulary lives here — Lydian dominant and Altered are its modes."},
    "dorian":           {"characteristic_chord": "IV", "compatible_chord_ids": ["min","min7","dom7","maj7"], "tip": "Minor with a raised 6th — the bright IV chord (major) is the tell. Miles Davis' 'So What'."},
    "phrygian":         {"characteristic_chord": "bII", "compatible_chord_ids": ["min","min7","dom7"], "tip": "Flamenco / metal darkness. The bII major chord is the dead giveaway."},
    "lydian":           {"characteristic_chord": "II", "compatible_chord_ids": ["maj7","maj9","add9"], "tip": "Major with a #4 — floating and cinematic. The II chord (major) is characteristic."},
    "mixolydian":       {"characteristic_chord": "bVII", "compatible_chord_ids": ["dom7","maj","add9"], "tip": "Rock and blues. Dominant 7 tonic and the bVII cadence — think 'Sweet Home Alabama'."},
    "locrian":          {"characteristic_chord": "i°", "compatible_chord_ids": ["dim","m7b5","dim7"], "tip": "The dark mode nobody plays as a tonic — but perfect for tension over a m7b5 chord."},
    "major_pentatonic": {"characteristic_chord": "I", "compatible_chord_ids": ["maj","add9","sus2"], "tip": "Impossible to sound wrong. Bright and open."},
    "minor_pentatonic": {"characteristic_chord": "i", "compatible_chord_ids": ["min","min7","dom7"], "tip": "The blues/rock lead scale. Bend the b5 for extra blues."},
    "blues":            {"characteristic_chord": "I7", "compatible_chord_ids": ["dom7","min7"], "tip": "Pentatonic + the blue note (b5). Play it over any dominant 7 or 12-bar."},
    "chromatic":        {"characteristic_chord": "any", "compatible_chord_ids": [], "tip": "All 12 notes. Use as passing tones, not as a home base."},
    "whole_tone":       {"characteristic_chord": "aug", "compatible_chord_ids": ["aug","dom7"], "tip": "Symmetric and unresolved — Debussy's dream. Sits perfectly on augmented and altered dominant chords."},
    "diminished":       {"characteristic_chord": "dim7", "compatible_chord_ids": ["dim7","dom7"], "tip": "Symmetric alternating whole/half steps. Sits on dim7 and altered dominant chords."},
}

CHORD_TYPICAL_SCALES = {
    "maj":       ["major", "lydian", "major_pentatonic"],
    "min":       ["natural_minor", "dorian", "phrygian", "minor_pentatonic"],
    "dim":       ["locrian", "diminished"],
    "aug":       ["whole_tone", "melodic_minor"],
    "sus2":      ["major", "mixolydian"],
    "sus4":      ["major", "mixolydian"],
    "maj7":      ["major", "lydian"],
    "min7":      ["dorian", "natural_minor"],
    "dom7":      ["mixolydian", "blues", "minor_pentatonic"],
    "m7b5":      ["locrian", "diminished"],
    "dim7":      ["diminished"],
    "min_maj7":  ["harmonic_minor", "melodic_minor"],
    "add9":      ["major", "lydian"],
    "maj9":      ["major", "lydian"],
    "min9":      ["dorian"],
    "dom9":      ["mixolydian", "blues"],
}

# Diatonic templates (chord type per scale degree + roman numeral)
DIATONIC_MAJOR = [
    ("I", "maj7"), ("ii", "min7"), ("iii", "min7"), ("IV", "maj7"),
    ("V", "dom7"), ("vi", "min7"), ("vii°", "m7b5"),
]
DIATONIC_MINOR = [  # natural minor
    ("i", "min7"), ("ii°", "m7b5"), ("bIII", "maj7"), ("iv", "min7"),
    ("v", "min7"), ("bVI", "maj7"), ("bVII", "dom7"),
]

CHORD_SYMBOL = {
    "maj": "", "min": "m", "dim": "°", "aug": "+", "sus2": "sus2", "sus4": "sus4",
    "maj7": "maj7", "min7": "m7", "dom7": "7", "m7b5": "m7♭5", "dim7": "°7",
    "min_maj7": "mMaj7", "add9": "add9", "maj9": "maj9", "min9": "m9", "dom9": "9",
}

CHORD_INTERVALS = {c["id"]: c["intervals"] for c in CHORDS}


# --- Roman numeral → chord name resolver (for iconic progressions) ---
MAJOR_SCALE_STEPS = [0, 2, 4, 5, 7, 9, 11]
MINOR_SCALE_STEPS = [0, 2, 3, 5, 7, 8, 10]
ROMAN_MAP = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7}


def _parse_key(key: str):
    key = key.strip()
    if key.endswith("m"):
        return normalize_note(key[:-1]), "minor"
    return normalize_note(key), "major"


def roman_to_chord(roman: str, key: str) -> str:
    """Expand a roman numeral like 'V7', 'ii7', 'bVII', 'vii°' against a key like 'C' or 'Am'."""
    tonic, mode = _parse_key(key)
    scale = MAJOR_SCALE_STEPS if mode == "major" else MINOR_SCALE_STEPS

    r = roman
    accidental = 0
    if r.startswith("b"):
        accidental = -1
        r = r[1:]
    elif r.startswith("#"):
        accidental = 1
        r = r[1:]

    # Grab roman digits (I..VII or i..vii)
    digit = ""
    for c in r:
        if c.upper() in "IV":
            digit += c
        else:
            break
    if not digit:
        return roman  # can't parse
    r = r[len(digit):]
    is_lower = digit[0].islower()
    degree = ROMAN_MAP.get(digit.upper())
    if not degree:
        return roman

    semitones = scale[degree - 1] + accidental
    root = transpose(tonic, semitones)
    suffix = r.strip()

    # Explicit qualities from the suffix
    if suffix == "°":
        return f"{root}°"
    if suffix in ("°7", "dim7"):
        return f"{root}°7"
    if suffix == "maj7":
        return f"{root}maj7"
    if suffix in ("m7♭5", "m7b5"):
        return f"{root}m7♭5"
    if suffix == "m7":
        return f"{root}m7"
    if suffix == "7":
        # Case-sensitive: uppercase = dominant 7, lowercase = minor 7 (rare notation)
        return f"{root}m7" if is_lower else f"{root}7"
    if suffix == "+":
        return f"{root}+"

    # Fall back on case
    return f"{root}m" if is_lower else root


def expand_progression(roman_list, key: str):
    return [{"roman": r, "chord_name": roman_to_chord(r, key)} for r in roman_list]


def diatonic_in_key(root: str, quality: str = "major"):
    """Return the 7 diatonic chords in a key with chord tones + scale-fit notes."""
    root = normalize_note(root)
    template = DIATONIC_MAJOR if quality == "major" else DIATONIC_MINOR
    scale = next(s for s in SCALES if s["id"] == ("major" if quality == "major" else "natural_minor"))
    parent_scale_notes = scale_notes(root, scale["intervals"])
    chords_out = []
    for i, (roman, chord_id) in enumerate(template):
        chord_root = parent_scale_notes[i]
        intervals = CHORD_INTERVALS[chord_id]
        tones = chord_notes(chord_root, intervals)
        chords_out.append({
            "roman": roman,
            "chord_id": chord_id,
            "chord_name": f"{chord_root}{CHORD_SYMBOL[chord_id]}",
            "root": chord_root,
            "notes": tones,
            "sound_good_notes": parent_scale_notes,
            "avoid": _avoid_notes(chord_id, tones, parent_scale_notes),
        })
    return {
        "key": f"{root} {'major' if quality == 'major' else 'minor'}",
        "root": root,
        "quality": quality,
        "scale_notes": parent_scale_notes,
        "chords": chords_out,
    }


def _avoid_notes(chord_id: str, tones, scale_notes_list):
    """Very light 'avoid note' heuristic: minor 9th above a chord tone."""
    avoid = []
    for n in scale_notes_list:
        if n in tones:
            continue
        for t in tones:
            # semitone above chord tone that isn't itself a chord tone
            if (NOTES.index(n) - NOTES.index(t)) % 12 == 1:
                avoid.append(n)
                break
    return avoid


# MIDI helpers
def note_to_midi(note: str, octave: int) -> int:
    return (octave + 1) * 12 + NOTES.index(normalize_note(note))

