import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2, Sparkles, Image as ImageIcon, Move, Settings, RotateCcw } from 'lucide-react';
import type { Experience, ExperiencePayload, Transform, UploadedFiles } from '@shared/types';
import { checkFileSize, limitsOf } from '@shared/plans';
import { createExperience, getMyExperience, updateExperience } from '../../api/experiences.api';
import { uploadToImageKit } from '../../api/upload';
import { apiError } from '../../api/client';
import { useAuthStore } from '../../stores/auth.store';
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

const ZERO: Transform = { scale: 1, rotationX: 0, rotationY: 0, rotationZ: 0, positionX: 0, positionY: 0, positionZ: 0 };

function TransformSlider({ label, value, onChange, min, max, step, unit = '' }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; unit?: string }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between">
        <Label className="text-zinc-400 text-xs font-medium">{label}</Label>
        <span className="text-[10px] text-zinc-500 font-mono bg-black/40 px-2 py-0.5 rounded border border-white/10">{value}{unit}</span>
      </div>
      <Slider value={[value]} onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)} min={min} max={max} step={step} />
    </div>
  );
}

/** /dashboard/new and /dashboard/x/:id/edit. Files go straight from the browser to ImageKit; the API only stores fileIds. */
export default function ExperienceEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // select the stored object; a fallback built inside the selector is new each render and loops forever
  const limits = useAuthStore((s) => s.me?.limits) ?? limitsOf({ role: 'user' });

  const [existing, setExisting] = useState<Experience | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [name, setName] = useState('');
  const [targetImage, setTargetImage] = useState<File | null>(null);
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [t, setT] = useState<Transform>(ZERO);
  const [defaultAnimation, setDefaultAnimation] = useState('');
  const [loopAnimation, setLoopAnimation] = useState(true);
  const [published, setPublished] = useState(true);
  const [animationNames, setAnimationNames] = useState<string[]>([]);
  const [step, setStep] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const set = (k: keyof Transform) => (v: number) => setT((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!id) return;
    getMyExperience(id).then((e) => {
      setExisting(e); reset(e);
    }, (err) => { toast.error(apiError(err, 'Could not load experience')); navigate('/dashboard'); })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  /** Back to the saved experience (edit) or a blank form (create). */
  function reset(e: Experience | null = existing) {
    setTargetImage(null); setModelFile(null); setAnimationNames([]);
    setName(e?.name ?? '');
    setT(e ? { scale: e.scale, rotationX: e.rotationX, rotationY: e.rotationY, rotationZ: e.rotationZ, positionX: e.positionX, positionY: e.positionY, positionZ: e.positionZ } : ZERO);
    setDefaultAnimation(e?.defaultAnimation ?? ''); setLoopAnimation(e?.loopAnimation ?? true); setPublished(e?.published ?? true);
  }

  /** Plan size limit, checked as soon as a file is picked; a refused file is not kept. */
  function fits(kind: 'target' | 'model', f: File) {
    const tooBig = checkFileSize(limits, kind, f.size);
    if (tooBig) toast.error(tooBig);
    return !tooBig;
  }

  async function pickModel(file: File) {
    if (!fits('model', file)) return;
    setModelFile(file);
    const names = await extractAnimationNames(file).catch(() => [] as string[]);
    setAnimationNames(names);
    if (names.length && !names.includes(defaultAnimation)) setDefaultAnimation(names[0]);
  }

  async function useDemoFiles() {
    setDemoLoading(true);
    try {
      const get = async (path: string, fileName: string, type: string) => {
        const r = await fetch(import.meta.env.BASE_URL + path);
        if (!r.ok) throw new Error(path);
        return new File([await r.blob()], fileName, { type });
      };
      const [img, glb] = await Promise.all([get('demo/target.png', 'target.png', 'image/png'), get('demo/robot.glb', 'robot.glb', 'model/gltf-binary')]);
      if (!name.trim()) setName('Robot on the card');
      setTargetImage(img);
      await pickModel(glb);
      setT({ ...ZERO, scale: 0.6 });
      toast.success('Demo image and model loaded');
    } catch {
      toast.error('Could not load the demo files');
    } finally {
      setDemoLoading(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name is required');
    if (!id && (!targetImage || !modelFile)) return toast.error('A target image and a GLB model are required');
    for (const [kind, f] of [['target', targetImage], ['model', modelFile]] as const) {
      const tooBig = f && checkFileSize(limits, kind, f.size);
      if (tooBig) return toast.error(tooBig);
    }
    try {
      const files: UploadedFiles = {};
      if (targetImage) {
        setStep('Compiling tracking features 0%');
        const { mindBuffer, thumbnailBlob } = await compileImageTarget(targetImage, (p) => setStep(`Compiling tracking features ${p}%`));
        setStep('Uploading target');
        files.target = await uploadToImageKit('target', targetImage, targetImage.name);
        files.tracking = await uploadToImageKit('tracking', new Blob([mindBuffer], { type: 'application/octet-stream' }), 'target.mind');
        files.thumbnail = await uploadToImageKit('thumbnail', thumbnailBlob, 'thumbnail.webp');
      }
      if (modelFile) files.model = await uploadToImageKit('model', modelFile, modelFile.name, (p) => setStep(`Uploading model ${p}%`));
      setStep('Saving');
      const payload: ExperiencePayload = { name: name.trim(), ...t, defaultAnimation, loopAnimation, published, ...(Object.keys(files).length ? { files } : {}) };
      const saved = id ? await updateExperience(id, payload) : await createExperience(payload);
      toast.success(id ? 'Saved' : 'Experience created');
      navigate(`/dashboard/x/${saved._id}`);
    } catch (err) {
      toast.error(apiError(err, 'Could not save the experience'));
    } finally {
      setStep(null);
    }
  }

  if (loading) return <AdminLayout><div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div></AdminLayout>;

  const busy = step !== null;
  return (
    <AdminLayout>
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-3 border-ink pb-6 mb-8">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
              <Sparkles className="w-8 h-8 text-primary" /> {id ? 'Edit Experience' : 'Create Experience'}
            </h2>
            <p className="text-zinc-400 text-sm mt-1.5">{id ? `Change ${existing?.name ?? 'this experience'}.` : 'A target image, an animated GLB, and where the model sits on the image.'}</p>
          </div>
        </div>

        <div>
          <form id="editor" onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 pb-24">
            <div className="space-y-8">
              <Card>
                <CardHeader className="p-6"><CardTitle className="text-lg font-bold flex items-center gap-2"><Settings className="w-5 h-5 text-primary" /> Details</CardTitle></CardHeader>
                <CardContent className="p-6 space-y-2">
                  <Label htmlFor="name">Experience name</Label>
                  <Input id="name" placeholder="e.g. Robot on my business card" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-6">
                  <CardTitle className="text-lg font-bold flex items-center gap-2"><ImageIcon className="w-5 h-5 text-primary" /> Target & model</CardTitle>
                  <CardDescription>{id ? 'Upload a file only to replace the current one.' : 'The image people point their camera at, and the GLB model that appears on it.'}</CardDescription>
                  <Button type="button" variant="outline" onClick={useDemoFiles} disabled={demoLoading || busy} className="mt-3 self-start gap-2">
                    {demoLoading && <Loader2 className="w-4 h-4 animate-spin" />} Use demo image + model
                  </Button>
                </CardHeader>
                <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2.5">
                    <Label>Target image</Label>
                    <FileUploader accept={{ 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] }} onFileSelect={(f) => { if (fits('target', f)) setTargetImage(f); }} currentFile={targetImage} previewUrl={existing?.targetImageUrl} id="target-image-upload" />
                    <p className="text-[11px] text-zinc-500">Busy, high-contrast images track best. Plain logos and text track badly.</p>
                  </div>
                  <div className="space-y-2.5">
                    <Label>3D model (GLB)</Label>
                    <FileUploader accept={{ 'model/gltf-binary': ['.glb'], 'application/octet-stream': ['.glb'] }} onFileSelect={pickModel} currentFile={modelFile} id="model-upload" />
                    <p className="text-[11px] text-zinc-500">Animations in the file are detected automatically.</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-6">
                  <CardTitle className="text-lg font-bold flex items-center gap-2"><Move className="w-5 h-5 text-primary" /> Placement</CardTitle>
                  <CardDescription>Scale 1 = the model is as wide as the target image.</CardDescription>
                </CardHeader>
                <CardContent className="p-6 space-y-8">
                  <TransformSlider label="Scale" value={t.scale} onChange={set('scale')} min={0.05} max={5} step={0.05} unit="x" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <TransformSlider label="Rotation X" value={t.rotationX} onChange={set('rotationX')} min={-180} max={180} step={1} unit="°" />
                    <TransformSlider label="Rotation Y" value={t.rotationY} onChange={set('rotationY')} min={-180} max={180} step={1} unit="°" />
                    <TransformSlider label="Rotation Z" value={t.rotationZ} onChange={set('rotationZ')} min={-180} max={180} step={1} unit="°" />
                    <TransformSlider label="Position X" value={t.positionX} onChange={set('positionX')} min={-2} max={2} step={0.01} />
                    <TransformSlider label="Position Y" value={t.positionY} onChange={set('positionY')} min={-2} max={2} step={0.01} />
                    <TransformSlider label="Position Z" value={t.positionZ} onChange={set('positionZ')} min={-2} max={2} step={0.01} />
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setT({ ...ZERO, scale: t.scale })}>Reset rotation and position</Button>
                </CardContent>
              </Card>

              <div className="flex flex-col sm:flex-row gap-6">
                <Card className="flex-1"><CardContent className="p-6 flex items-center justify-between">
                  <div><Label htmlFor="loop">Loop animation</Label><p className="text-xs text-zinc-500">Play the animation forever.</p></div>
                  <Switch id="loop" checked={loopAnimation} onCheckedChange={setLoopAnimation} />
                </CardContent></Card>
                <Card className="flex-1"><CardContent className="p-6 flex items-center justify-between">
                  <div><Label htmlFor="published">Published</Label><p className="text-xs text-zinc-500">Anyone with the link can view it.</p></div>
                  <Switch id="published" checked={published} onCheckedChange={setPublished} />
                </CardContent></Card>
              </div>
            </div>

            <div className="space-y-6">
              <div className="lg:sticky lg:top-4 space-y-6">
                <Card className="overflow-hidden">
                  <CardHeader className="p-4"><CardTitle className="text-sm font-bold">Live preview</CardTitle></CardHeader>
                  <CardContent className="ink-panel p-0 aspect-square max-h-[50vh] min-h-[300px] relative overflow-hidden">
                    <LivePreview targetImage={targetImage} modelFile={modelFile} fallbackTargetUrl={existing?.targetImageUrl} fallbackModelUrl={existing?.modelFileUrl}
                      {...t} defaultAnimation={defaultAnimation} loopAnimation={loopAnimation} fit={modelFile || !existing ? 'auto' : existing.fit} />
                  </CardContent>
                </Card>
                {animationNames.length > 0 && (
                  <div className="space-y-2">
                    <Label htmlFor="animation">Animation</Label>
                    <select id="animation" value={defaultAnimation} onChange={(e) => setDefaultAnimation(e.target.value)} className="w-full px-4 py-3 rounded border-2 border-ink bg-card text-sm">
                      {animationNames.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* actions float bottom-right, above the mobile nav bar */}
      <div className="fixed bottom-20 md:bottom-6 right-4 md:right-8 z-40 flex items-center gap-3">
        <Button type="button" variant="outline" onClick={() => reset()} disabled={busy} className="gap-2 bg-[#fff]">
          <RotateCcw className="w-4 h-4" /> Reset
        </Button>
        <Button type="submit" form="editor" disabled={busy} className="gap-2 px-6 btn-red">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {busy ? step : id ? 'Save Changes' : 'Create Experience'}
        </Button>
      </div>
    </AdminLayout>
  );
}
