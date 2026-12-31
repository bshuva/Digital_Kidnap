import { Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing.jsx";
import Participant from "./pages/Participant.jsx";
import Operator from "./pages/Operator.jsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/session/:code" element={<Participant />} />
      <Route path="/session/:code/operator" element={<Operator />} />
    </Routes>
  );
}
