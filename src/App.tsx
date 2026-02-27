import { useAuth } from '@/hooks/useAuth';
import { Dashboard } from '@/pages/Dashboard';
import { EvaluationView } from '@/pages/EvaluationView';
import { useState, useEffect } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { LogIn, GraduationCap } from 'lucide-react';

export default function App() {
  const { user, loading, login } = useAuth();
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);

  useEffect(() => {
    const handleSelectSheet = (e: any) => {
      setSelectedSheetId(e.detail);
    };
    window.addEventListener('select-sheet', handleSelectSheet);
    return () => window.removeEventListener('select-sheet', handleSelectSheet);
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Spinner size="lg" className="text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background p-6">
        <div className="max-w-md w-full space-y-8 text-center animate-fade-in">
          <div className="flex justify-center">
            <div className="p-4 bg-primary/10 rounded-2xl">
              <GraduationCap className="h-12 w-12 text-primary" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl tracking-tight font-heading">CanvasEval Pro</h1>
            <p className="text-muted-foreground text-lg">
              The professional answer sheet evaluation and annotation tool for educators.
            </p>
          </div>
          <Button onClick={login} size="lg" className="w-full gap-2 text-lg h-12 shadow-lg hover:shadow-primary/20 transition-all">
            <LogIn className="h-5 w-5" />
            Sign in to Start Evaluating
          </Button>
        </div>
        <Toaster />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/20">
      {selectedSheetId ? (
        <EvaluationView 
          sheetId={selectedSheetId} 
          onClose={() => setSelectedSheetId(null)} 
        />
      ) : (
        <Dashboard onSelectSheet={setSelectedSheetId} />
      )}
      <Toaster position="top-center" richColors />
    </div>
  );
}