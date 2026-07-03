import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { MidiProvider } from "@/contexts/MidiContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AuthCallback from "@/pages/AuthCallback";
import Generate from "@/pages/Generate";
import Scales from "@/pages/Scales";
import Chords from "@/pages/Chords";
import Progressions from "@/pages/Progressions";
import Saved from "@/pages/Saved";
import KeyExplorer from "@/pages/KeyExplorer";
import EarTraining from "@/pages/EarTraining";
import SharedProgression from "@/pages/SharedProgression";
import Analyze from "@/pages/Analyze";

function AppRouter() {
  const location = useLocation();
  // Handle Emergent Google Auth callback (session_id in URL fragment)
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/p/:slug" element={<SharedProgression />} />
      <Route path="/generate" element={<ProtectedRoute><Generate /></ProtectedRoute>} />
      <Route path="/analyze" element={<ProtectedRoute><Analyze /></ProtectedRoute>} />
      <Route path="/scales" element={<ProtectedRoute><Scales /></ProtectedRoute>} />
      <Route path="/chords" element={<ProtectedRoute><Chords /></ProtectedRoute>} />
      <Route path="/progressions" element={<ProtectedRoute><Progressions /></ProtectedRoute>} />
      <Route path="/key" element={<ProtectedRoute><KeyExplorer /></ProtectedRoute>} />
      <Route path="/ear-training" element={<ProtectedRoute><EarTraining /></ProtectedRoute>} />
      <Route path="/saved" element={<ProtectedRoute><Saved /></ProtectedRoute>} />
      <Route path="*" element={<Landing />} />
    </Routes>
  );
}

export default function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <MidiProvider>
            <AppRouter />
          </MidiProvider>
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}
