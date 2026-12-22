import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { Loader2, Sparkles, Image, Box, Move, Settings, ArrowLeft } from 'lucide-react';
import { useExperienceStore } from '../../stores/experience.store';
import { compileImageTarget } from '../../utils/mindar-compiler';
import { extractAnimationNames } from '../../utils/model-parser';
import AdminLayout from '../../components/admin/AdminLayout';
import FileUploader from '../../components/admin/FileUploader';
import LivePreview from '../../components/admin/LivePreview';
import { Input } from '../../components/ui/input';
import { Slider } from '../../components/ui/slider';
import { Switch } from '../../components/ui/switch';
import { Button } from '../../components/ui/button';
import { Label } from '../../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';

export default function CreateExperiencePage() {
  const navigate = useNavigate();
  const { createExperience, isLoading } = useExperienceStore();

  const [name, setName] = useState('');
  const [targetImage, setTargetImage] = useState<File | null>(null);
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [scale, setScale] = useState(1);
  const [rotationX, setRotationX] = useState(0);
  const [rotationY, setRotationY] = useState(0);
  const [rotationZ, setRotationZ] = useState(0);
  const [positionX, setPositionX] = useState(0);
  const [positionY, setPositionY] = useState(0);
  const [positionZ, setPositionZ] = useState(0);
  const [defaultAnimation, setDefaultAnimation] = useState('');
  const [loopAnimation, setLoopAnimation] = useState(true);
  const [published, setPublished] = useState(false);
  const [animationNames, setAnimationNames] = useState<string[]>([]);
  const [compilationProgress, setCompilationProgress] = useState(0);
  const [isCompiling, setIsCompiling] = useState(false);

  async function handleModelSelect(file: File) {
    setModelFile(file);
    try {
      const names = await extractAnimationNames(file);
      setAnimationNames(names);
      if (names.length > 0) setDefaultAnimation(names[0]);
    } catch {
      setAnimationNames([]);
    }
  }

  // Fills the form with the demo target (MindAR sample card) and an animated robot shipped in /demo.
  const [loadingDemo, setLoadingDemo] = useState(false);
  async function useDemoFiles() {
    setLoadingDemo(true);
    try {
      const get = async (path: string, name: string, type: string) => {
        const r = await fetch(import.meta.env.BASE_URL + path);
        if (!r.ok) throw new Error(path);
        return new File([await r.blob()], name, { type });
      };
      const [img, glb] = await Promise.all([get('demo/target.png', 'target.png', 'image/png'), get('demo/robot.glb', 'robot.glb', 'model/gltf-binary')]);
      if (!name.trim()) setName('Demo: Robot on the card');
      setTargetImage(img);
      await handleModelSelect(glb);
      setScale(0.1);
      setPublished(true);
      toast.success('Demo image and model loaded');
    } catch {
      toast.error('Could not load the demo files');
    } finally {
      setLoadingDemo(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    if (!targetImage) {
      toast.error('Target image is required');
      return;
    }
    if (!modelFile) {
      toast.error('3D model is required');
      return;
    }

    try {
      setIsCompiling(true);
      setCompilationProgress(0);

      const { mindBuffer, thumbnailBlob } = await compileImageTarget(targetImage, (progress) => {
        setCompilationProgress(progress);
      });

      setIsCompiling(false);

      const formData = new FormData();
      formData.append('name', name);
      formData.append('targetImage', targetImage);
      formData.append('trackingFile', new Blob([mindBuffer], { type: 'application/octet-stream' }), 'target.mind');
      formData.append('modelFile', modelFile);
      formData.append('thumbnail', thumbnailBlob, 'thumbnail.webp');
      formData.append('scale', String(scale));
      formData.append('rotationX', String(rotationX));
      formData.append('rotationY', String(rotationY));
      formData.append('rotationZ', String(rotationZ));
      formData.append('positionX', String(positionX));
      formData.append('positionY', String(positionY));
      formData.append('positionZ', String(positionZ));
      formData.append('defaultAnimation', defaultAnimation);
      formData.append('loopAnimation', String(loopAnimation));
      formData.append('published', String(published));

      await createExperience(formData);
      toast.success('Experience created!');
      navigate('/admin');
    } catch (err) {
      setIsCompiling(false);
      toast.error('Failed to create experience');
      console.error(err);
    }
  }

  return (
    <AdminLayout noScroll>
      <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col h-full overflow-hidden">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-3 border-ink pb-6 shrink-0 mb-8">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
              <Sparkles className="w-8 h-8 text-primary" />
              Create Experience
            </h2>
            <p className="text-zinc-400 text-sm mt-1.5">Build a target-based augmented reality experience.</p>
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" variant="ghost" onClick={() => navigate('/admin')} className="text-zinc-300 hover:text-white">
              Cancel
            </Button>
            <Button type="submit" form="create-form" disabled={isLoading || isCompiling} className="bg-zinc-800 hover:bg-zinc-700 text-white gap-2 font-medium px-6">
              {(isLoading || isCompiling) && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Experience
            </Button>
          </div>
        </div>


        <div className="flex-1 overflow-y-auto min-h-0 pr-2 custom-scrollbar">
          <form id="create-form" onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8">

            <div className="space-y-8">
              {/* Card 1: Details */}
              <Card className="bg-card border-white/5 rounded-2xl overflow-hidden shadow-sm">
                <CardHeader className="p-6 border-b border-white/5">
                  <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
                    <Settings className="w-5 h-5 text-primary" />
                    General Details
                  </CardTitle>
                  <CardDescription className="text-zinc-400">Give your AR experience a recognizable title.</CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-zinc-300 font-medium">Experience Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g. Interactive Robot Arm"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="bg-black/40 border-white/10 text-white h-10 px-4 focus-visible:ring-primary placeholder:text-zinc-600"
                      required
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Card 2: Uploads */}
              <Card className="bg-card border-white/5 rounded-2xl overflow-hidden shadow-sm">
                <CardHeader className="p-6 border-b border-white/5">
                  <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
                    <Image className="w-5 h-5 text-primary" />
                    Target & Model Assets
                  </CardTitle>
                  <CardDescription className="text-zinc-400">Upload target trigger image and 3D animated GLB model.</CardDescription>
                  <Button type="button" variant="outline" onClick={useDemoFiles} disabled={loadingDemo} className="mt-3 self-start gap-2">
                    {loadingDemo && <Loader2 className="w-4 h-4 animate-spin" />}
                    Use demo image + model
                  </Button>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2.5">
                      <Label className="text-zinc-300 font-medium">Target Image</Label>
                      <FileUploader
                        accept={{ 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] }}
                        onFileSelect={setTargetImage}
                        currentFile={targetImage}
                        id="target-image-upload"
                      />
                      <p className="text-[10px] text-zinc-500">Supported formats: JPG, PNG, WEBP. Use high contrast images.</p>
                    </div>

                    <div className="space-y-2.5">
                      <Label className="text-zinc-300 font-medium">3D Model (GLB)</Label>
                      <FileUploader
                        accept={{ 'model/gltf-binary': ['.glb'], 'application/octet-stream': ['.glb'] }}
                        onFileSelect={handleModelSelect}
                        currentFile={modelFile}
                        id="model-upload"
                      />
                      <p className="text-[10px] text-zinc-500">Animations inside GLB files will be automatically parsed.</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Compilation progress */}
              {isCompiling && (
                <Card className="bg-primary/5 border-primary/20 rounded-2xl overflow-hidden">
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center gap-3 text-sm font-semibold text-white">
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      Compiling tracking features...
                    </div>
                    <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-primary transition-all duration-300 relative overflow-hidden"
                        style={{ width: `${compilationProgress}%` }}
                      >
                        <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-400 font-mono">{compilationProgress}% completed</p>
                  </CardContent>
                </Card>
              )}

              {/* Card 4: Spatial Transforms */}
              <Card className="bg-card border-white/5 rounded-2xl overflow-hidden shadow-sm">
                <CardHeader className="p-6 border-b border-white/5">
                  <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
                    <Move className="w-5 h-5 text-primary" />
                    Spatial Placement (Transform)
                  </CardTitle>
                  <CardDescription className="text-zinc-400">Tune target scale, offset positions, and rotational alignments.</CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-8">
                  {/* Scale */}
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <Label className="text-zinc-300 font-medium">Model Scale</Label>
                      <div className="flex items-center gap-2 bg-black/40 px-3 py-1 rounded border border-white/10">
                        <span className="text-xs text-zinc-300 font-mono">{scale}x</span>
                      </div>
                    </div>
                    <Slider value={[scale]} onValueChange={(v) => setScale(Array.isArray(v) ? v[0] : v)} min={0.1} max={10} step={0.1} />
                  </div>

                  {/* Rotations */}
                  <div className="space-y-6 pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-300 font-semibold text-sm">Rotation Offsets (Degrees)</Label>
                      <Button variant="ghost" size="sm" className="text-xs h-7 text-zinc-400 hover:text-white" onClick={(e) => { e.preventDefault(); setRotationX(0); setRotationY(0); setRotationZ(0); }}>Reset</Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <Label className="text-zinc-400 text-xs font-medium">Rotation X</Label>
                          <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{rotationX}°</span>
                        </div>
                        <Slider value={[rotationX]} onValueChange={(v) => setRotationX(Array.isArray(v) ? v[0] : v)} min={-180} max={180} step={1} />
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <Label className="text-zinc-400 text-xs font-medium">Rotation Y</Label>
                          <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{rotationY}°</span>
                        </div>
                        <Slider value={[rotationY]} onValueChange={(v) => setRotationY(Array.isArray(v) ? v[0] : v)} min={-180} max={180} step={1} />
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <Label className="text-zinc-400 text-xs font-medium">Rotation Z</Label>
                          <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{rotationZ}°</span>
                        </div>
                        <Slider value={[rotationZ]} onValueChange={(v) => setRotationZ(Array.isArray(v) ? v[0] : v)} min={-180} max={180} step={1} />
                      </div>
                    </div>
                  </div>

                  {/* Positions */}
                  <div className="space-y-6 pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-300 font-semibold text-sm">Position Offsets</Label>
                      <Button variant="ghost" size="sm" className="text-xs h-7 text-zinc-400 hover:text-white" onClick={(e) => { e.preventDefault(); setPositionX(0); setPositionY(0); setPositionZ(0); }}>Reset</Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <Label className="text-zinc-400 text-xs font-medium">Position X</Label>
                          <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{positionX}</span>
                        </div>
                        <Slider value={[positionX]} onValueChange={(v) => setPositionX(Array.isArray(v) ? v[0] : v)} min={-5} max={5} step={0.01} />
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <Label className="text-zinc-400 text-xs font-medium">Position Y</Label>
                          <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{positionY}</span>
                        </div>
                        <Slider value={[positionY]} onValueChange={(v) => setPositionY(Array.isArray(v) ? v[0] : v)} min={-5} max={5} step={0.01} />
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <Label className="text-zinc-400 text-xs font-medium">Position Z</Label>
                          <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{positionZ}</span>
                        </div>
                        <Slider value={[positionZ]} onValueChange={(v) => setPositionZ(Array.isArray(v) ? v[0] : v)} min={-5} max={5} step={0.01} />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Preferences Switches */}
              <div className="flex flex-col sm:flex-row gap-6">
                <Card className="flex-1 bg-card border-white/5 rounded-2xl">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="loop" className="text-white font-medium">Loop Animations</Label>
                      <p className="text-xs text-zinc-500">Play animation sequence in an infinite loop.</p>
                    </div>
                    <Switch id="loop" checked={loopAnimation} onCheckedChange={setLoopAnimation} />
                  </CardContent>
                </Card>

                <Card className="flex-1 bg-card border-white/5 rounded-2xl">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="published" className="text-white font-medium">Publish Instantly</Label>
                      <p className="text-xs text-zinc-500">Make this AR experience public immediately.</p>
                    </div>
                    <Switch id="published" checked={published} onCheckedChange={setPublished} />
                  </CardContent>
                </Card>
              </div>
            </div>

            <div className="space-y-6">
              <div className="sticky top-0 space-y-6">
                <Card className="bg-card border-white/5 rounded-2xl overflow-hidden shadow-sm">
                  <CardHeader className="p-4 border-b border-white/5 flex flex-row items-center justify-between">
                    <CardTitle className="text-sm font-bold text-white">Live Preview</CardTitle>
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-white/8 bg-white/5 text-white text-[10px] font-bold tracking-wider uppercase">
                      <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse opacity-60"></div>
                      Real-time
                    </div>
                  </CardHeader>
                  <CardContent className="p-0 bg-black aspect-square max-h-[50vh] min-h-[300px] flex flex-col items-center justify-center relative border-b border-white/5 overflow-hidden">
                    {targetImage || modelFile ? (
                      <LivePreview 
                        targetImage={targetImage}
                        modelFile={modelFile}
                        scale={scale}
                        rotationX={rotationX}
                        rotationY={rotationY}
                        rotationZ={rotationZ}
                        positionX={positionX}
                        positionY={positionY}
                        positionZ={positionZ}
                        defaultAnimation={defaultAnimation}
                        loopAnimation={loopAnimation}
                      />
                    ) : (
                      <div className="text-zinc-600 flex flex-col items-center gap-3">
                        <Image className="w-10 h-10 opacity-50" />
                        <span className="text-xs font-medium uppercase tracking-wider">Upload assets to preview</span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {animationNames.length > 0 && (
                  <div className="space-y-3">
                    <Label className="text-xs font-bold text-zinc-400 uppercase tracking-wider pl-1">Animation Sequence</Label>
                    <select
                      id="animation"
                      value={defaultAnimation}
                      onChange={(e) => setDefaultAnimation(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-white/10 bg-card text-white text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary shadow-sm"
                    >
                      {animationNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="p-4 rounded-xl bg-white/5 border border-white/8 text-sm text-zinc-300 flex gap-3 leading-relaxed shadow-sm">
                  <div className="shrink-0 text-base">✨</div>
                  <p><strong>Pro Tip:</strong> You can adjust the scale and placement while previewing the model in real-time before saving your experience.</p>
                </div>
              </div>
            </div>
          </form>
        </div>
      </motion.div>
    </AdminLayout>
  );
}
