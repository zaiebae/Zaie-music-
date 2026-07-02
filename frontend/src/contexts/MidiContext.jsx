import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { midiToNoteName, midiToPitch } from "@/lib/music";
import { playNote } from "@/lib/audio";

const MidiContext = createContext({
  supported: false,
  inputs: [],
  connected: false,
  activeNoteNames: new Set(),
  activeMidi: new Set(),
  enabled: true,
  setEnabled: () => {},
});

export function MidiProvider({ children }) {
  const [supported, setSupported] = useState(false);
  const [inputs, setInputs] = useState([]);
  const [activeMidi, setActiveMidi] = useState(() => new Set());
  const [enabled, setEnabled] = useState(true);
  const enabledRef = useRef(enabled);
  useEffect(() => { enabledRef.current = enabled; }, [enabled]);

  const handleMessage = useCallback((msg) => {
    if (!enabledRef.current) return;
    const [status, note, velocity] = msg.data;
    const cmd = status & 0xf0;
    if (cmd === 0x90 && velocity > 0) {
      setActiveMidi((s) => {
        const n = new Set(s); n.add(note); return n;
      });
      playNote(midiToPitch(note), "4n").catch(() => {});
      // Auto-release visual after 800ms in case note-off is missed
      setTimeout(() => {
        setActiveMidi((s) => {
          if (!s.has(note)) return s;
          const n = new Set(s); n.delete(note); return n;
        });
      }, 800);
    } else if (cmd === 0x80 || (cmd === 0x90 && velocity === 0)) {
      setActiveMidi((s) => {
        if (!s.has(note)) return s;
        const n = new Set(s); n.delete(note); return n;
      });
    }
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.requestMIDIAccess) return;
    setSupported(true);
    let access;
    const attach = () => {
      const list = Array.from(access.inputs.values());
      list.forEach((i) => { i.onmidimessage = handleMessage; });
      setInputs(list.map((i) => i.name || "MIDI input"));
    };
    navigator.requestMIDIAccess({ sysex: false })
      .then((a) => {
        access = a;
        attach();
        a.onstatechange = attach;
      })
      .catch(() => {});
    return () => {
      if (access) {
        Array.from(access.inputs.values()).forEach((i) => { i.onmidimessage = null; });
      }
    };
  }, [handleMessage]);

  const activeNoteNames = new Set(Array.from(activeMidi).map(midiToNoteName));

  return (
    <MidiContext.Provider value={{
      supported, inputs, connected: inputs.length > 0,
      activeNoteNames, activeMidi, enabled, setEnabled,
    }}>
      {children}
    </MidiContext.Provider>
  );
}

export const useMidi = () => useContext(MidiContext);
