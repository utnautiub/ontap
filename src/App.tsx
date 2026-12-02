import { useEffect, useLayoutEffect, useState } from 'react'
import { HashRouter, Route, Routes, Link, useLocation } from 'react-router-dom'
import { BottomNav, Header, useBottomNavVisible } from '@/components/layout/Header'
import { UpdateBanner } from '@/components/PwaUI'
import { AppSidebar, SidebarContent } from '@/components/layout/AppSidebar'
import { Toaster } from '@/components/ui/sonner'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useSettingsEffects } from '@/hooks/useSettingsEffects'
import { cn } from '@/lib/utils'
import HomePage from '@/pages/HomePage'
import DashboardPage from '@/pages/DashboardPage'
import SubjectPage from '@/pages/SubjectPage'
import QuizPage from '@/pages/QuizPage'
import ResultPage from '@/pages/ResultPage'
import BrowsePage from '@/pages/BrowsePage'
import FormatGuidePage from '@/pages/FormatGuidePage'
import SettingsPage from '@/pages/SettingsPage'
import FlashcardPage from '@/pages/FlashcardPage'

function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-2xl font-semibold">Không tìm thấy trang</h1>
      <Button asChild className="mt-6">
        <Link to="/">Về trang chủ</Link>
      </Button>
    </div>
  )
}

function AnimatedRoutes() {
  const location = useLocation()
  // Sang trang mới luôn bắt đầu từ đầu trang (trước đây giữ vị trí cuộn cũ → đồng hồ thi bị khuất)
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])
  return (
    <div key={location.pathname} className="animate-fade-up">
      <Routes location={location}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/subjects" element={<HomePage />} />
        <Route path="/guide" element={<FormatGuidePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/s/:id" element={<SubjectPage />} />
        <Route path="/s/:id/quiz" element={<QuizPage />} />
        <Route path="/s/:id/result" element={<ResultPage />} />
        <Route path="/s/:id/browse" element={<BrowsePage />} />
        <Route path="/s/:id/cards" element={<FlashcardPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  )
}

function Shell() {
  useSettingsEffects()
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setMenuOpen(false), [pathname])
  const bottomNav = useBottomNavVisible()

  return (
    <div className="flex min-h-screen flex-col">
      <Header onOpenMenu={() => setMenuOpen(true)} />
      <UpdateBanner />
      <div className="flex flex-1">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <main className={cn('@container mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8', bottomNav && 'pb-24 md:pb-8')}>
            <AnimatedRoutes />
          </main>
          <footer className="hidden border-t py-4 text-center text-xs text-muted-foreground md:block">Dữ liệu và tiến độ được lưu ngay trên trình duyệt của bạn.</footer>
        </div>
      </div>

      <BottomNav />

      {/* Menu môn học trên màn hình nhỏ */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="gap-0 p-0">
          <SheetTitle className="border-b px-4 py-3.5 text-base">Môn học</SheetTitle>
          <SheetDescription className="sr-only">Danh sách môn học và các phần để ôn</SheetDescription>
          <SidebarContent onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
      <Toaster />
    </HashRouter>
  )
}
