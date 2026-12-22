import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic, Music, Save, Upload } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch, buildMediaUrl } from '../services/api';

interface VoiceProvider {
  id: string;
  role: 'spoken_voiceover' | 'background_music';
  name: string;
  available: boolean;
  offline: boolean;
  modelCount?: number;
  notes: string;
}

interface VoiceHealthReport {
  automatedTtsReady: boolean;
  manualUploadReady: boolean;
  bgmGeneratorReady: boolean;
  modelsDirectory: string;
  detectedModels: string[];
  providers: VoiceProvider[];
}

interface MithiVoiceOption {
  id: string;
  label: string;
  gender: 'female' | 'male';
  notes: string;
}

const FALLBACK_MITHI_VOICES: MithiVoiceOption[] = [
  { id: 'vaidehi', label: 'Vaidehi (Female)', gender: 'female', notes: 'Clear, balanced Indian narration.' },
  { id: 'charvi', label: 'Charvi (Female)', gender: 'female', notes: 'Warm conversational tone.' },
  { id: 'ahana', label: 'Ahana (Female)', gender: 'female', notes: 'Crisp studio female delivery.' },
  { id: 'malini', label: 'Malini (Female)', gender: 'female', notes: 'Calm, poised storytelling voice.' },
  { id: 'jahnavi', label: 'Jahnavi (Female)', gender: 'female', notes: 'Soft, devotional-friendly pacing.' },
  { id: 'siddhant', label: 'Siddhant (Male)', gender: 'male', notes: 'Grounded Indian male narrator.' },
  { id: 'satvik', label: 'Satvik (Male)', gender: 'male', notes: 'Steady, warm male tone.' },
  { id: 'anirban', label: 'Anirban (Male)', gender: 'male', notes: 'Expressive clear male delivery.' },
  { id: 'nakul', label: 'Nakul (Male)', gender: 'male', notes: 'Neutral modern broadcast voice.' },
  { id: 'vasant', label: 'Vasant (Male)', gender: 'male', notes: 'Deep calm male narration.' },
];

export const VoiceStudioPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [sampleText, setSampleText] = useState('दशमार्ग वैदिक पंचांग और दैनिक राशिफल स्टूडियो में आपका स्वागत है।');
  const [language, setLanguage] = useState<'hi' | 'en'>('hi');
  const [provider, setProvider] = useState('edge_neural_swara');
  const [defaultProvider, setDefaultProvider] = useState('edge_neural_swara');
  const [mithiVoiceHi, setMithiVoiceHi] = useState('vaidehi');
  const [mithiVoiceEn, setMithiVoiceEn] = useState('vaidehi');
  const [testMithiVoice, setTestMithiVoice] = useState('vaidehi');
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [defaultsFeedback, setDefaultsFeedback] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1.15);
  const [pitch, setPitch] = useState(0);
  const [tone, setTone] = useState('energetic_hook');
  const [volume, setVolume] = useState(1.0);
  const [bgmDuration, setBgmDuration] = useState(15);
  const [generating, setGenerating] = useState(false);
  const [generatingBgm, setGeneratingBgm] = useState(false);
  const [latestAudioId, setLatestAudioId] = useState<number | null>(null);
  const [latestFallbackWarning, setLatestFallbackWarning] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: healthData } = useQuery({
    queryKey: ['voice-health'],
    queryFn: () => apiFetch<VoiceHealthReport>('/voice/health'),
  });

  const { data: profilesData } = useQuery({
    queryKey: ['voice-profiles'],
    queryFn: () =>
      apiFetch<{
        profiles: Array<{ id: string; name: string; language: string; provider: string; description: string }>;
        tonePresets?: Array<{ id: string; label: string; pitchOffsetHz: number; rateOffsetPct: number; description: string }>;
        mithiVoices?: MithiVoiceOption[];
        settings: {
          provider?: string;
          mithiVoiceHi?: string;
          mithiVoiceEn?: string;
          tone?: string;
          language?: 'hi' | 'en';
          speed?: number;
          pitch?: number;
          volume?: number;
          pronunciationDictionary: Record<string, string>;
        };
        audioAssets: Array<{ id: number; asset_type: string; title: string; metadata: string; created_at: string }>;
      }>('/voice/profiles'),
  });

  useEffect(() => {
    const s = profilesData?.settings;
    if (!s) return;
    if (s.provider) {
      setDefaultProvider(s.provider);
      setProvider(s.provider);
    }
    if (s.mithiVoiceHi) setMithiVoiceHi(s.mithiVoiceHi);
    if (s.mithiVoiceEn) setMithiVoiceEn(s.mithiVoiceEn);
    if (s.tone) setTone(s.tone);
    if (s.language === 'hi' || s.language === 'en') setLanguage(s.language);
    if (typeof s.speed === 'number') setSpeed(s.speed);
    if (typeof s.pitch === 'number') setPitch(s.pitch);
    if (typeof s.volume === 'number') setVolume(s.volume);
  }, [profilesData?.settings]);

  useEffect(() => {
    setTestMithiVoice(language === 'hi' ? mithiVoiceHi : mithiVoiceEn);
  }, [language, mithiVoiceHi, mithiVoiceEn]);

  const handleSaveDefaults = async () => {
    setSavingDefaults(true);
    setDefaultsFeedback(null);
    setErrorMsg(null);
    try {
      const current = profilesData?.settings || { pronunciationDictionary: {} };
      await apiFetch('/settings/voice', {
        method: 'PATCH',
        body: JSON.stringify({
          ...current,
          provider: defaultProvider,
          mithiVoiceHi,
          mithiVoiceEn,
          tone,
          speed,
          pitch,
          volume,
        }),
      });
      setDefaultsFeedback(
        `Saved default TTS (${defaultProvider}) · Mithi Hindi: ${mithiVoiceHi} · Mithi English: ${mithiVoiceEn}.`
      );
      queryClient.invalidateQueries({ queryKey: ['voice-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save default voice settings.');
    } finally {
      setSavingDefaults(false);
    }
  };

  const handleGenerateVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setStatusMsg(null);
    setLatestFallbackWarning(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{
        id: number;
        providerUsed: string;
        voiceLabel?: string;
        voiceoverProduced: boolean;
        durationSec: number;
        fallbackUsed?: boolean;
        fallbackReason?: string;
      }>('/voice/generate', {
        method: 'POST',
        body: JSON.stringify({
          text: sampleText,
          language,
          provider,
          mithiVoice: provider === 'mithi_v2_flash' ? testMithiVoice : undefined,
          speed,
          pitch,
          tone,
          volume,
        }),
      });
      setLatestAudioId(res.id);
      if (res.fallbackUsed) {
        setLatestFallbackWarning(
          `Mithi/preferred TTS was unavailable; automatically fell back to ${res.voiceLabel || res.providerUsed}.${res.fallbackReason ? ` (${res.fallbackReason})` : ''}`
        );
      }
      setStatusMsg(
        `Generated ${res.durationSec}s mastered voiceover via ${res.voiceLabel || res.providerUsed}.`
      );
      queryClient.invalidateQueries({ queryKey: ['voice-profiles'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Spoken voiceover provider unavailable.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateBgm = async () => {
    setGeneratingBgm(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ durationSec: number }>('/voice/bgm', {
        method: 'POST',
        body: JSON.stringify({ durationSec: bgmDuration, volume: 0.35 }),
      });
      setStatusMsg(`Generated ${res.durationSec}s separate Vedic harmonic BGM track (not a spoken voiceover).`);
      queryClient.invalidateQueries({ queryKey: ['voice-profiles'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'BGM generation failed.');
    } finally {
      setGeneratingBgm(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append('audio', file);
      fd.append('title', file.name);
      const res = await apiFetch<{ validation: { durationSec: number; sampleRate: number } }>('/voice/upload', {
        method: 'POST',
        body: fd,
      });
      setStatusMsg(
        `Validated & normalized manual voiceover (${res.validation.durationSec}s, ${res.validation.sampleRate}Hz): ${file.name}`
      );
      queryClient.invalidateQueries({ queryKey: ['voice-profiles'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audio upload validation failed.');
    }
  };

  const providers = healthData?.providers || [];
  const ttsProviders = providers.filter((p) => p.role === 'spoken_voiceover' && p.id !== 'manual_upload');
  const tonePresets = profilesData?.tonePresets || [
    { id: 'warm_host', label: 'Warm Host (Human-Like)', pitchOffsetHz: -3, rateOffsetPct: -4, description: 'Gentle chest warmth & melodic pitch flow.' },
    { id: 'calm_spiritual', label: 'Calm Spiritual', pitchOffsetHz: -5, rateOffsetPct: -8, description: 'Soothing devotional cadence.' },
    { id: 'natural', label: 'Natural Neutral', pitchOffsetHz: 0, rateOffsetPct: 0, description: 'Balanced studio read.' },
    { id: 'energetic_hook', label: 'Engaging Reel Host', pitchOffsetHz: 2, rateOffsetPct: 3, description: 'Brighter pitch swing for Reels.' },
    { id: 'authoritative', label: 'Deep Broadcast Anchor', pitchOffsetHz: -7, rateOffsetPct: -5, description: 'Lower grounded news-anchor pitch.' },
  ];
  const audioAssets = profilesData?.audioAssets || [];
  const mithiVoices = profilesData?.mithiVoices?.length ? profilesData.mithiVoices : FALLBACK_MITHI_VOICES;
  const femaleMithiVoices = mithiVoices.filter((v) => v.gender === 'female');
  const maleMithiVoices = mithiVoices.filter((v) => v.gender === 'male');
  const dict = profilesData?.settings?.pronunciationDictionary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#1C1915]">Voiceover & Audio Track Studio</h1>
          <p className="text-xs text-[#6E6557] mt-1">
            Mithi v2 Flash (HTTP microservice) is the default TTS engine with automatic fallback to Swara / Madhur Neural → Google TTS when offline.
          </p>
        </div>
        {healthData && (
          <div className="text-xs px-3 py-1.5 rounded-lg bg-white border border-[#C6A45B]/35 text-[#4A4236]">
            Automated TTS: <span className={healthData.automatedTtsReady ? 'text-emerald-700 font-semibold' : 'text-amber-800 font-semibold'}>{healthData.automatedTtsReady ? 'Ready' : 'Not Installed'}</span> · Manual Upload: <span className="text-emerald-700 font-semibold">Ready</span>
          </div>
        )}
      </div>

      {/* Default TTS & Mithi v2 Flash Voice Settings */}
      <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#1C1915]">Default TTS Engine & Mithi v2 Flash Voices</h2>
            <p className="text-xs text-[#6E6557] mt-0.5">
              Choose your default Hindi and English voices for automatic video generation. If Mithi is offline, female voices fall back to Swara/Neerja and male voices fall back to Madhur/Prabhat, then Google TTS.
            </p>
          </div>
          {isAdmin ? (
            <button
              type="button"
              disabled={savingDefaults}
              onClick={handleSaveDefaults}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingDefaults ? 'Saving...' : 'Save Voice Defaults'}</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#6E6557]">Admin role required to save global defaults</span>
          )}
        </div>

        {defaultsFeedback && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-600/25 text-xs text-emerald-800">
            {defaultsFeedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[#6E6557] mb-1">Default TTS Provider</label>
            <select
              value={defaultProvider}
              disabled={!isAdmin}
              onChange={(e) => setDefaultProvider(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
            >
              <option value="edge_neural_swara">Swara / Neerja Neural (Default · Female)</option>
              <option value="mithi_v2_flash">Mithi v2 Flash (Auto Fallback)</option>
              <option value="edge_neural_madhur">Madhur / Prabhat Neural (Male)</option>
              <option value="google_tts">Google Speech TTS</option>
              <option value="piper_local">Piper Local ONNX (Offline)</option>
              <option value="espeak_ng">eSpeak NG (Offline)</option>
            </select>
          </div>
          <div>
            <label className="block text-[#6E6557] mb-1">Default Hindi Voice (Mithi v2 Flash)</label>
            <select
              value={mithiVoiceHi}
              disabled={!isAdmin}
              onChange={(e) => setMithiVoiceHi(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
            >
              <optgroup label="Female Voices">
                {femaleMithiVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} — {v.notes}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Male Voices">
                {maleMithiVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} — {v.notes}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div>
            <label className="block text-[#6E6557] mb-1">Default English Voice (Mithi v2 Flash)</label>
            <select
              value={mithiVoiceEn}
              disabled={!isAdmin}
              onChange={(e) => setMithiVoiceEn(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
            >
              <optgroup label="Female Voices">
                {femaleMithiVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} — {v.notes}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Male Voices">
                {maleMithiVoices.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} — {v.notes}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>
      </div>

      {/* Detected Voice Providers */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {providers.map((p) => (
          <div key={p.id} className="bg-white border border-[#C6A45B]/45 rounded-xl p-4 space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-[#6E6557]">
              {p.role === 'spoken_voiceover' ? 'Spoken Voice' : 'Background Music'}
            </div>
            <div className="text-xs font-semibold text-[#1C1915]">{p.name}</div>
            <div className={`text-[11px] font-medium ${p.available ? 'text-emerald-700' : 'text-amber-800'}`}>
              {p.available ? 'Available' : 'Fallback Active'} · {p.offline ? 'Offline' : 'Online'}
            </div>
            <div className="text-[11px] text-[#6E6557] leading-snug">{p.notes}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-5">
          <form onSubmit={handleGenerateVoice} className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1C1915]">Spoken Voiceover Track (TTS / Upload)</h2>
              <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE9DC] border border-[#C6A45B]/45 text-xs text-[#1C1915] cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-[#9A7225]" />
                <span>Upload WAV/MP3</span>
                <input type="file" accept=".wav,.mp3,.ogg,.m4a" onChange={handleUpload} className="hidden" />
              </label>
            </div>

            {statusMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-600/25 text-xs text-emerald-800 space-y-2">
                <div>{statusMsg}</div>
                {latestFallbackWarning && (
                  <div className="p-2 rounded bg-amber-50 border border-amber-400/50 text-amber-900 text-[11px]">
                    {latestFallbackWarning}
                  </div>
                )}
                {latestAudioId && (
                  <audio controls className="w-full h-8" src={buildMediaUrl(`/media/${latestAudioId}/stream`)} />
                )}
              </div>
            )}
            {errorMsg && <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-600/30 text-xs text-amber-900">{errorMsg}</div>}

            <textarea
              rows={4}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              className="w-full p-3 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-sm font-devanagari text-[#1C1915]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#6E6557] mb-1">TTS Provider</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
                >
                  {ttsProviders.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.available ? '' : '(Fallback Active)'}
                    </option>
                  ))}
                </select>
              </div>
              {provider === 'mithi_v2_flash' ? (
                <div>
                  <label className="block text-[#6E6557] mb-1">Mithi Voice (Test)</label>
                  <select
                    value={testMithiVoice}
                    onChange={(e) => setTestMithiVoice(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
                  >
                    {mithiVoices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[#6E6557] mb-1">Voice Tone Preset</label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
                  >
                    {tonePresets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[#6E6557] mb-1">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'hi' | 'en')}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 text-[#1C1915]"
                >
                  <option value="hi">Hindi</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#6E6557] mb-1">Speed ({speed.toFixed(2)}×)</label>
                <input
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.05}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full accent-[#D99B32] mt-1.5"
                />
              </div>
              <div>
                <label className="block text-[#6E6557] mb-1">
                  Pitch Trim ({pitch >= 0 ? `+${pitch}` : pitch} Hz)
                </label>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="w-full accent-[#D99B32] mt-1.5"
                />
              </div>
              <div>
                <label className="block text-[#6E6557] mb-1">Gain ({Math.round(volume * 100)}%)</label>
                <input
                  type="range"
                  min={0.2}
                  max={1.2}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-full accent-[#D99B32] mt-1.5"
                />
              </div>
            </div>
            <p className="text-[11px] text-[#6E6557]">
              {tonePresets.find((t) => t.id === tone)?.description} Synthesized at 96 kbps with sentence-by-sentence pitch flow and warm broadcast EQ/compression.
            </p>

            <button
              type="submit"
              disabled={generating}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D99B32] hover:bg-[#C6A45B] text-[#1C1915] font-semibold text-xs"
            >
              <Mic className="h-4 w-4" />
              <span>{generating ? 'Synthesizing Voiceover...' : 'Generate Spoken Voiceover'}</span>
            </button>
          </form>

          {/* Separate Background Music Bed Card */}
          <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#1C1915]">Background Music Bed (Separate Audio Track)</h2>
            <p className="text-xs text-[#6E6557]">
              Generates a pure 432Hz/136.1Hz harmonic tanpura bed explicitly labeled as background music (`voiceoverProduced: false`).
            </p>
            <div className="flex items-center gap-3 text-xs">
              <label className="text-[#4A4236]">Duration (sec)</label>
              <input
                type="number"
                min={4}
                max={180}
                value={bgmDuration}
                onChange={(e) => setBgmDuration(Number(e.target.value))}
                className="w-24 px-2.5 py-1.5 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/45 font-mono text-[#1C1915]"
              />
              <button
                type="button"
                disabled={generatingBgm}
                onClick={handleGenerateBgm}
                className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#EFE9DC] border border-[#C6A45B]/35 text-[#1C1915] font-medium"
              >
                <Music className="h-3.5 w-3.5 text-[#9A7225]" />
                <span>{generatingBgm ? 'Generating BGM...' : 'Generate Harmonic BGM'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Studio Audio Library + Pronunciation Dictionary */}
        <div className="space-y-6">
          <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#1C1915]">Audio Track Library (Spoken vs BGM)</h2>
            {audioAssets.length === 0 ? (
              <div className="text-xs text-[#6E6557]">No generated or uploaded audio tracks yet.</div>
            ) : (
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {audioAssets.map((a) => {
                  let meta: Record<string, unknown> = {};
                  try {
                    meta = JSON.parse(a.metadata || '{}');
                  } catch {
                    meta = {};
                  }
                  const roleLabel =
                    a.asset_type === 'bgm_audio'
                      ? 'BGM Bed'
                      : meta.fallbackUsed
                        ? 'Google Fallback'
                        : meta.normalized
                          ? 'Spoken · Mastered'
                          : 'Spoken Voice';
                  return (
                    <div key={a.id} className="p-3 rounded-lg bg-[#F4EFE4] border border-[#C6A45B]/35 space-y-2">
                      <div className="flex justify-between items-center text-xs gap-2">
                        <span className="font-medium text-[#1C1915] truncate">{a.title}</span>
                        <span className={`font-mono text-[11px] shrink-0 ${meta.fallbackUsed ? 'text-amber-800' : 'text-[#9A7225]'}`}>{roleLabel}</span>
                      </div>
                      <audio controls className="w-full h-8" src={buildMediaUrl(`/media/${a.id}/stream`)} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#C6A45B]/45 rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[#1C1915]">Hindi Pronunciation Dictionary</h2>
            <div className="divide-y divide-[#C6A45B]/20 text-xs font-devanagari">
              {Object.entries(dict).map(([k, v]) => (
                <div key={k} className="py-2 flex justify-between">
                  <span className="text-[#1C1915]">{k}</span>
                  <span className="text-[#9A7225]">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
