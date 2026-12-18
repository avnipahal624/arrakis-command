import { createRoot } from "react-dom/client";
import { useState } from "react";
import { Campaign } from "./Campaign";
import "./cinema.css";
import { Basin } from "./basin/Basin";
function App() {
  const [strategy, set] = useState(false);
  return strategy ? (
    <Campaign back3D={() => set(false)} />
  ) : (
    <Basin strategy={() => set(true)} />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
