import { useState, useEffect, useRef } from 'react';
import { blink } from '@/lib/blink';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Plus, Upload, FileText, CheckCircle2, Clock, Trash2, LogOut, GraduationCap, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface AnswerSheet {
  id: string;
  file_name: string;
  image_url: string;
  marks: number;
  status: 'pending' | 'reviewed';
  created_at: string;
}

export function Dashboard({ onSelectSheet }: { onSelectSheet: (id: string) => void }) {
  const { user, logout } = useAuth();
  const [sheets, setSheets] = useState<AnswerSheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef2 = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSheets();
  }, []);

  async function loadSheets() {
    try {
      setLoading(true);
      const data = await blink.db.answer_sheets.list({
        orderBy: { created_at: 'desc' }
      }) as AnswerSheet[];
      setSheets(data);
    } catch (error) {
      console.error('Failed to load sheets:', error);
      toast.error('Failed to load your answer sheets.');
    } finally {
      setLoading(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    const toastId = toast.loading(`Uploading ${files.length} image(s)...`);

    try {
      let successCount = 0;
      for (const file of Array.from(files)) {
        try {
          const ext = file.name.split('.').pop() || 'jpg';
          const { publicUrl } = await blink.storage.upload(
            file,
            `sheets/${user?.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
          );

          await blink.db.answer_sheets.create({
            userId: user?.id,
            fileName: file.name,
            imageUrl: publicUrl,
            status: 'pending',
            marks: 0
          });
          successCount++;
        } catch (fileError) {
          console.error(`Failed to upload ${file.name}:`, fileError);
        }
      }

      if (successCount > 0) {
        toast.success(`Successfully uploaded ${successCount} image(s)`, { id: toastId });
        loadSheets();
      } else {
        toast.error('All uploads failed. Please try again.', { id: toastId });
      }
    } catch (error) {
      console.error('Upload failed:', error);
      toast.error('Upload failed. Please try again.', { id: toastId });
    } finally {
      setUploading(false);
      // Reset file inputs so same files can be selected again
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (fileInputRef2.current) fileInputRef2.current.value = '';
    }
  }

  async function deleteSheet(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this sheet?')) return;

    try {
      await blink.db.answer_sheets.delete(id);
      setSheets(prev => prev.filter(s => s.id !== id));
      toast.success('Sheet deleted');
    } catch (error) {
      toast.error('Failed to delete sheet');
    }
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <header className="h-16 border-b px-6 flex items-center justify-between bg-white z-10">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-primary/10 rounded-lg">
            <GraduationCap className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-xl font-heading tracking-tight">CanvasEval Pro</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col items-end mr-2">
            <span className="text-sm font-medium">{user?.displayName}</span>
            <span className="text-xs text-muted-foreground">{user?.email}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={logout} title="Sign Out">
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-secondary/30 p-6">
        <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-3xl font-heading tracking-tight">Your Sheets</h2>
              <p className="text-muted-foreground">Manage and evaluate your student answer sheets.</p>
            </div>
            <div>
              <input 
                ref={fileInputRef}
                type="file" 
                multiple 
                accept="image/jpeg,image/png,image/jpg" 
                className="hidden" 
                onChange={handleFileUpload}
                disabled={uploading}
              />
              <Button disabled={uploading} className="gap-2 shadow-md" onClick={() => fileInputRef.current?.click()}>
                {uploading ? <Spinner size="sm" /> : <Plus className="h-4 w-4" />}
                Upload Sheets
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <Spinner size="lg" className="text-primary" />
            </div>
          ) : sheets.length === 0 ? (
            <div className="h-96 flex flex-col items-center justify-center border-2 border-dashed border-primary/20 rounded-3xl bg-white/50 p-12 text-center">
              <div className="p-4 bg-primary/5 rounded-full mb-4">
                <Upload className="h-12 w-12 text-primary/40" />
              </div>
              <h3 className="text-xl font-medium mb-2">No sheets uploaded yet</h3>
              <p className="text-muted-foreground mb-6 max-w-xs">
                Upload student answer images to start evaluating them.
              </p>
              <div>
                <input 
                  ref={fileInputRef2}
                  type="file" 
                  multiple 
                  accept="image/jpeg,image/png,image/jpg" 
                  className="hidden" 
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
                <Button disabled={uploading} variant="outline" className="gap-2 border-primary/30 text-primary hover:bg-primary/5" onClick={() => fileInputRef2.current?.click()}>
                  <Upload className="h-4 w-4" />
                  Select Images
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {sheets.map((sheet) => (
                <Card 
                  key={sheet.id} 
                  className="group cursor-pointer border-none shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden ring-1 ring-primary/5 hover:ring-primary/20 bg-white"
                  onClick={() => onSelectSheet(sheet.id)}
                >
                  <div className="aspect-[3/4] overflow-hidden relative">
                    <img 
                      src={sheet.image_url} 
                      alt={sheet.file_name} 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                    <div className="absolute top-3 right-3 flex gap-2">
                      <Button 
                        variant="destructive" 
                        size="icon" 
                        className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => deleteSheet(sheet.id, e)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="absolute bottom-3 left-3">
                      <Badge className={cn(
                        "font-medium shadow-sm",
                        sheet.status === 'reviewed' ? "bg-emerald-500 hover:bg-emerald-600" : "bg-amber-500 hover:bg-amber-600"
                      )}>
                        {sheet.status === 'reviewed' ? 'Reviewed' : 'Pending'}
                      </Badge>
                    </div>
                  </div>
                  <CardHeader className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <CardTitle className="text-sm font-medium truncate leading-none">
                          {sheet.file_name}
                        </CardTitle>
                        <CardDescription className="text-xs flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(sheet.created_at).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-lg font-heading font-bold text-primary">{sheet.marks}</span>
                        <span className="text-[10px] text-muted-foreground block leading-none">MARKS</span>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
