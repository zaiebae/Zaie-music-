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
