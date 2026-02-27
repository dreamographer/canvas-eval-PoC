import { useState, useEffect, useRef, useMemo } from 'react';
import { blink } from '@/lib/blink';
import { Button } from '@/components/ui/button';
import { 
  ArrowLeft, 
  Save, 
  RotateCcw, 
  ZoomIn, 
  ZoomOut, 
  RotateCw, 
  FlipHorizontal, 
  FlipVertical, 
  Eraser, 
  Check, 
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Undo2,
  Redo2,
  MousePointer2,
  Pencil,
  Circle
} from 'lucide-react';
import { toast } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Canvas, FabricImage, PencilBrush, Point } from 'fabric';

interface AnswerSheet {
  id: string;
  file_name: string;
  image_url: string;
  marks: number;
  status: 'pending' | 'reviewed';
  annotations: string;
}

export function EvaluationView({ sheetId, onClose }: { sheetId: string; onClose: () => void }) {
  const [sheet, setSheet] = useState<AnswerSheet | null>(null);
  const [allSheets, setAllSheets] = useState<AnswerSheet[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [marks, setMarks] = useState(0);
  
  // Fabric state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvas = useRef<Canvas | null>(null);
  const [activeTool, setActiveTool] = useState<'select' | 'red' | 'green' | 'eraser'>('red');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  useEffect(() => {
    loadSheetData();
  }, [sheetId]);

  async function loadSheetData() {
    try {
      setLoading(true);
      
      // Load current sheet
      const data = await blink.db.answer_sheets.get(sheetId) as AnswerSheet;
      if (data) {
        setSheet(data);
        setMarks(data.marks);
        
        // Load all sheets to handle navigation
        const list = await blink.db.answer_sheets.list({
          orderBy: { created_at: 'desc' }
        }) as AnswerSheet[];
        setAllSheets(list);
        
        const idx = list.findIndex(s => s.id === sheetId);
        setCurrentIndex(idx);
        
        // Wait a bit for DOM to be ready
        setTimeout(() => initCanvas(data), 100);
      }
    } catch (error) {
      toast.error('Failed to load sheet details');
      onClose();
    } finally {
      setLoading(false);
    }
  }

  function initCanvas(data: AnswerSheet) {
    if (!canvasRef.current) return;

    // Dispose existing canvas if any
    if (fabricCanvas.current) {
      fabricCanvas.current.dispose();
    }

    const canvas = new Canvas(canvasRef.current, {
      width: window.innerWidth - 320,
      height: window.innerHeight - 64,
      backgroundColor: '#f8fafc',
    });

    fabricCanvas.current = canvas;

    // Load image
    FabricImage.fromURL(data.image_url, { crossOrigin: 'anonymous' }).then((img) => {
      const scale = Math.min(
        (canvas.width! * 0.85) / img.width!,
        (canvas.height! * 0.85) / img.height!
      );
      
      img.set({
        scaleX: scale,
        scaleY: scale,
        left: canvas.width! / 2,
        top: canvas.height! / 2,
        originX: 'center',
        originY: 'center',
        selectable: false,
        evented: false,
      });

      canvas.add(img);
      canvas.sendObjectToBack(img);
      
      // Load existing annotations if any
      if (data.annotations) {
        try {
          const json = JSON.parse(data.annotations);
          // In Fabric v6, loadFromJSON is a promise
          canvas.loadFromJSON(json).then(() => {
            canvas.renderAll();
          });
        } catch (e) {
          console.error('Failed to parse annotations', e);
        }
      }
      
      canvas.renderAll();
      // Start with red marker tool
      setTool('red', canvas);
    });

    // Handle delete key for eraser
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const activeObjects = canvas.getActiveObjects();
        if (activeObjects.length > 0) {
          canvas.remove(...activeObjects);
          canvas.discardActiveObject();
          canvas.renderAll();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Handle resize
    const handleResize = () => {
      canvas.setDimensions({
        width: window.innerWidth - 320,
        height: window.innerHeight - 64
      });
      canvas.renderAll();
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }

  function setTool(tool: 'select' | 'red' | 'green' | 'eraser', canvasInstance?: Canvas) {
    const canvas = canvasInstance || fabricCanvas.current;
    if (!canvas) return;

    setActiveTool(tool);

    if (tool === 'select' || tool === 'eraser') {
      canvas.isDrawingMode = false;
      // Eraser in this simple implementation is just select + delete
      if (tool === 'eraser') {
        toast.info('Select an annotation and press Delete to remove it', { duration: 2000 });
      }
    } else {
      canvas.isDrawingMode = true;
      const brush = new PencilBrush(canvas);
      brush.width = 4;
      brush.color = tool === 'red' ? '#ef4444' : '#10b981';
      canvas.freeDrawingBrush = brush;
    }
  }

  async function handleSave(silent = false) {
    if (!fabricCanvas.current || !sheet) return;

    try {
      if (!silent) setSaving(true);
      const json = fabricCanvas.current.toJSON();
      
      await blink.db.answer_sheets.update(sheet.id, {
        marks,
        annotations: JSON.stringify(json),
        status: 'reviewed'
      });
      
      if (!silent) toast.success('Evaluation saved successfully');
    } catch (error) {
      if (!silent) toast.error('Failed to save evaluation');
    } finally {
      if (!silent) setSaving(false);
    }
  }

  // View controls (not saved)
  function handleZoom(delta: number) {
    if (!fabricCanvas.current) return;
    const newZoom = Math.max(0.1, Math.min(5, zoom + delta));
    setZoom(newZoom);
    fabricCanvas.current.setZoom(newZoom);
  }

  function handleRotate() {
    setRotation((prev) => (prev + 90) % 360);
  }

  function navigate(direction: 'prev' | 'next') {
    const newIdx = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (newIdx >= 0 && newIdx < allSheets.length) {
      // Auto-save before navigating
      handleSave(true);
      onClose(); // In a real app we'd just update state, but for simplicity we close and reopen
      // We need to wait a tiny bit to trigger the update in App.tsx
      setTimeout(() => {
        const nextSheet = allSheets[newIdx];
        // We can't directly call setSelectSheet from here because it's in App.tsx
        // but since we close it, we'll tell the user to re-open it or we'll handle it via callback
      }, 0);
    }
  }

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Spinner size="lg" className="text-primary" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-secondary/20 overflow-hidden">
      {/* Header */}
      <header className="h-16 border-b px-6 flex items-center justify-between bg-white z-10 shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="h-8 w-[1px] bg-border mx-1" />
          <div>
            <h2 className="text-lg font-heading tracking-tight leading-none">{sheet?.file_name}</h2>
            <p className="text-xs text-muted-foreground mt-1">Student Evaluation Mode</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-secondary/50 p-1 rounded-lg">
            <Button 
              variant={activeTool === 'select' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setTool('select')}
              className="h-8 px-2"
              title="Select / Move"
            >
              <MousePointer2 className="h-4 w-4" />
            </Button>
            <Button 
              variant={activeTool === 'red' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setTool('red')}
              className="h-8 px-2 text-red-500 hover:text-red-600"
              title="Red Marker"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button 
              variant={activeTool === 'green' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setTool('green')}
              className="h-8 px-2 text-emerald-500 hover:text-emerald-600"
              title="Green Marker"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button 
              variant={activeTool === 'eraser' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setTool('eraser')}
              className="h-8 px-2"
              title="Eraser (Select + Delete)"
            >
              <Eraser className="h-4 w-4" />
            </Button>
          </div>

          <div className="h-8 w-[1px] bg-border mx-1" />

          <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-lg">
            <Button variant="ghost" size="icon" onClick={() => handleZoom(0.1)} className="h-8 w-8" title="Zoom In">
              <ZoomIn className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => handleZoom(-0.1)} className="h-8 w-8" title="Zoom Out">
              <ZoomOut className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleRotate} className="h-8 w-8" title="Rotate 90°">
              <RotateCw className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setFlipH(!flipH)} className={cn("h-8 w-8", flipH && "bg-primary/10 text-primary")} title="Flip Horizontal">
              <FlipHorizontal className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setFlipV(!flipV)} className={cn("h-8 w-8", flipV && "bg-primary/10 text-primary")} title="Flip Vertical">
              <FlipVertical className="h-4 w-4" />
            </Button>
          </div>

          <div className="h-8 w-[1px] bg-border mx-1" />

          <div className="flex items-center gap-1">
             <Button 
               variant="outline" 
               size="icon" 
               onClick={() => {
                 const nextSheet = allSheets[currentIndex - 1];
                 if (nextSheet) {
                    handleSave(true);
                    onClose();
                    setTimeout(() => window.dispatchEvent(new CustomEvent('select-sheet', { detail: nextSheet.id })), 10);
                 }
               }} 
               className="h-8 w-8"
               disabled={currentIndex <= 0}
               title="Previous Sheet"
             >
               <ChevronLeft className="h-4 w-4" />
             </Button>
             <Button 
               variant="outline" 
               size="icon" 
               onClick={() => {
                 const nextSheet = allSheets[currentIndex + 1];
                 if (nextSheet) {
                    handleSave(true);
                    onClose();
                    setTimeout(() => window.dispatchEvent(new CustomEvent('select-sheet', { detail: nextSheet.id })), 10);
                 }
               }} 
               className="h-8 w-8"
               disabled={currentIndex >= allSheets.length - 1 || currentIndex === -1}
               title="Next Sheet"
             >
               <ChevronRight className="h-4 w-4" />
             </Button>
          </div>

          <Button 
            onClick={() => handleSave()} 
            disabled={saving}
            className="gap-2 ml-2 shadow-sm bg-primary hover:bg-primary/90"
          >
            {saving ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
            Save Review
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas Area */}
        <div className="flex-1 relative flex items-center justify-center overflow-hidden">
          <div 
            className="transition-transform duration-300 shadow-2xl bg-white"
            style={{ 
              transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`
            }}
          >
            <canvas ref={canvasRef} />
          </div>
        </div>

        {/* Sidebar */}
        <aside className="w-80 bg-white border-l p-6 flex flex-col gap-8 shadow-sm">
          <div className="space-y-4">
            <Label className="text-base font-medium">Evaluation Summary</Label>
            <div className="p-4 bg-secondary/30 rounded-2xl space-y-4">
              <div className="space-y-2">
                <Label htmlFor="marks" className="text-xs text-muted-foreground uppercase tracking-wider">Assign Numeric Marks</Label>
                <div className="relative">
                  <Input 
                    id="marks"
                    type="number" 
                    value={marks} 
                    onChange={(e) => setMarks(Number(e.target.value))}
                    className="text-3xl font-heading font-bold h-16 bg-white border-primary/20 focus:border-primary transition-all pr-12"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                    PTS
                  </div>
                </div>
              </div>
              
              <div className="pt-2 border-t border-primary/10 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <Badge variant={sheet?.status === 'reviewed' ? 'default' : 'secondary'} className={cn(
                  sheet?.status === 'reviewed' ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20" : "bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
                )}>
                  {sheet?.status === 'reviewed' ? 'Review Complete' : 'Needs Review'}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-4">
            <Label className="text-base font-medium">Helpful Tips</Label>
            <div className="space-y-3">
              {[
                { icon: Pencil, text: "Use red for corrections and green for correct answers.", color: "text-primary" },
                { icon: Eraser, text: "Select annotations to delete them or press Delete/Backspace.", color: "text-amber-500" },
                { icon: RotateCcw, text: "View controls only help viewing and aren't saved.", color: "text-blue-500" },
                { icon: Save, text: "Always remember to click Save Review before closing.", color: "text-emerald-500" }
              ].map((tip, i) => (
                <div key={i} className="flex gap-3 text-sm text-muted-foreground bg-secondary/10 p-3 rounded-xl">
                  <tip.icon className={cn("h-4 w-4 shrink-0 mt-0.5", tip.color)} />
                  <p>{tip.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t mt-auto">
             <Button variant="outline" className="w-full gap-2 border-primary/20 text-primary hover:bg-primary/5" onClick={() => {
               if (fabricCanvas.current) {
                 fabricCanvas.current.clear();
                 // Re-add image
                 initCanvas(sheet!);
               }
             }}>
               <RotateCcw className="h-4 w-4" />
               Reset Annotations
             </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
