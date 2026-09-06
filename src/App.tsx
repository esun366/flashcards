import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DeckPage } from "./pages/DeckPage";
import { FlashcardsPage } from "./pages/FlashcardsPage";
import { LearnPage } from "./pages/LearnPage";
import { NotFound } from "./pages/NotFound";
import { QuizPage } from "./pages/QuizPage";
import { SubjectPage } from "./pages/SubjectPage";
import { SubjectsPage } from "./pages/SubjectsPage";

// The question generator and its settings load only when visited.
const GeneratePage = lazy(() =>
  import("./pages/GeneratePage").then((m) => ({ default: m.GeneratePage })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<SubjectsPage />} />
            <Route path="/subjects/:subjectId" element={<SubjectPage />} />
            <Route path="/decks/:deckId" element={<DeckPage />} />
            <Route
              path="/decks/:deckId/flashcards"
              element={<FlashcardsPage />}
            />
            <Route path="/decks/:deckId/learn" element={<LearnPage />} />
            <Route path="/decks/:deckId/quiz" element={<QuizPage />} />
            <Route path="/generate" element={<GeneratePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}
