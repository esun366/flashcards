import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { DeckPage } from './pages/DeckPage'
import { FlashcardsPage } from './pages/FlashcardsPage'
import { LearnPage } from './pages/LearnPage'
import { NotFound } from './pages/NotFound'
import { QuizPage } from './pages/QuizPage'
import { SubjectPage } from './pages/SubjectPage'
import { SubjectsPage } from './pages/SubjectsPage'

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<SubjectsPage />} />
          <Route path="/subjects/:subjectId" element={<SubjectPage />} />
          <Route path="/decks/:deckId" element={<DeckPage />} />
          <Route path="/decks/:deckId/flashcards" element={<FlashcardsPage />} />
          <Route path="/decks/:deckId/learn" element={<LearnPage />} />
          <Route path="/decks/:deckId/quiz" element={<QuizPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}
