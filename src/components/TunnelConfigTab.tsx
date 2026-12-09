import React, { useState, useEffect, useCallback } from 'react';
import {
  Radio,
  Globe,
  Wifi,
  Shield,
  ShieldCheck,
  Key,
  Lock,
  Unlock,
  ExternalLink,
  Copy,
  Check,
  Play,
  Square,
  RefreshCw,
  AlertCircle,
  Info,
  Plus,
  Trash2,
  HelpCircle,
  Smartphone,
  Laptop,
  Terminal,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  Sparkles,
  Layers,
  Star,
  ToggleLeft,
  ToggleRight,
  Edit2,
  X,
} from 'lucide-react';
import {
  TunnelConfig,
  TunnelStatus,
  TunnelTargetService,
} from '../types';
import {
  DEFAULT_TUNNEL_CONFIG,
  apiGetTunnelConfig,
  apiSaveTunnelConfig,
  apiGetTunnelStatus,
  apiStartTunnel,
  apiStopTunnel,
  apiInstallZrokBinary,
  apiGetAllowedHosts,
  apiSaveAllowedHosts,
} from '../utils/localWorkspaceStorage';


interface TunnelConfigTabProps {
  onShowStatusMessage?: (msg: string, type: 'success' | 'warning' | 'error' | 'info') => void;
}

export const TunnelConfigTab: React.FC<TunnelConfigTabProps> = ({ onShowStatusMessage }) => {
  const [config, setConfig] = useState<TunnelConfig>(DEFAULT_TUNNEL_CONFIG);
  const [status, setStatus] = useState<TunnelStatus>({
    isRunning: false,
    binaryInstalled: false,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [isStopping, setIsStopping] = useState<boolean>(false);
  const [isInstallingBinary, setIsInstallingBinary] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // UI state
  const [showToken, setShowToken] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showLogs, setShowLogs] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  // New target modal/inline input
  const [isAddingTarget, setIsAddingTarget] = useState<boolean>(false);
  const [newTargetLabel, setNewTargetLabel] = useState<string>('');
  const [newTargetPort, setNewTargetPort] = useState<string>('');
  const [newTargetSubdir, setNewTargetSubdir] = useState<string>('');

  // Allowed hosts state
  const [allowAllHosts, setAllowAllHosts] = useState<boolean>(true);
  const [allowedHostsList, setAllowedHostsList] = useState<string[]>([
    'localhost',
    '127.0.0.1',
    '.shares.zrok.io',
    'bongangubo.shares.zrok.io',
  ]);
  const [activeTunnelHost, setActiveTunnelHost] = useState<string>('bongangubo.shares.zrok.io');
  const [newHostInput, setNewHostInput] = useState<string>('');
  const [editingHostIndex, setEditingHostIndex] = useState<number | null>(null);
  const [editingHostValue, setEditingHostValue] = useState<string>('');
  const [isSavingAllowedHosts, setIsSavingAllowedHosts] = useState<boolean>(false);

  const notify = (msg: string, type: 'success' | 'warning' | 'error' | 'info') => {
    if (onShowStatusMessage) {
      onShowStatusMessage(msg, type);
    }
  };

  // 1. Fetch initial configuration & status
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [cfgRes, statRes, hostsRes] = await Promise.all([
        apiGetTunnelConfig().catch(() => ({ success: false, config: DEFAULT_TUNNEL_CONFIG })),
        apiGetTunnelStatus().catch(() => ({
          success: false,
          status: { isRunning: false, binaryInstalled: false },
        })),
        apiGetAllowedHosts().catch(() => ({
          success: false,
          config: { allowAll: true, hosts: ['localhost', '127.0.0.1', '.shares.zrok.io', 'bongangubo.shares.zrok.io'] },
          activeTunnelHost: 'bongangubo.shares.zrok.io',
        })),
      ]);

      if (cfgRes?.config) {
        // Auto-detect browser port if targetServices doesn't have current port
        const currentBrowserPort = Number(window.location.port) || 3000;
        const services = cfgRes.config.targetServices || DEFAULT_TUNNEL_CONFIG.targetServices;
        
        // Ensure Station Hub service matches current port
        const updatedServices = services.map(s => {
          if (s.isStationHub || s.id === 'station-hub') {
            return { ...s, port: currentBrowserPort };
          }
          return s;
        });

        setConfig({
          ...cfgRes.config,
          targetServices: updatedServices,
        });
      }

      if (statRes) {
        setStatus((statRes as any).status || statRes);
      }

      if (hostsRes?.config) {
        setAllowAllHosts(hostsRes.config.allowAll !== false);
        if (Array.isArray(hostsRes.config.hosts)) {
          setAllowedHostsList(hostsRes.config.hosts);
        }
        if (hostsRes.activeTunnelHost) {
          setActiveTunnelHost(hostsRes.activeTunnelHost);
        }
      }
    } catch (err: any) {
      console.warn('Could not load tunnel settings:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Poll status every 5 seconds while modal is open to keep URL and PID in sync
    const interval = setInterval(() => {
      apiGetTunnelStatus()
        .then(res => {
          if (res) setStatus((res as any).status || res);
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [loadData]);

  // 2. Save Configuration
  const handleSave = async (customConfig?: TunnelConfig) => {
    setIsSaving(true);
    const toSave: TunnelConfig = {
      ...(customConfig || config),
      allowAllHosts,
      allowedHosts: allowedHostsList,
    };
    try {
      await Promise.all([
        apiSaveTunnelConfig(toSave),
        apiSaveAllowedHosts({
          allowAll: allowAllHosts,
          hosts: allowedHostsList,
        }),
      ]);
      notify('✅ Mobile Tunnel configuration & allowed hosts saved', 'success');
    } catch (err: any) {
      notify(`❌ Error saving tunnel settings: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // 3. Start Tunnel
  const handleStart = async () => {
    if (!status.binaryInstalled) {
      notify('⚠️ Please install the Zrok binary first by clicking "Install Zrok CLI".', 'warning');
      return;
    }

    const enabledServices = config.targetServices.filter(s => s.enabled);

    if (enabledServices.length === 0) {
      notify('⚠️ At least one target service must be toggled ON before starting the tunnel.', 'warning');
      return;
    }

    if (config.mode === 'persistent' && !config.vanityName.trim()) {
      notify('⚠️ A Vanity Subdomain name is required for Persistent Mode (e.g. "bongangubo").', 'warning');
      return;
    }

    // Warn about missing subdirectories for multi-port
    if (enabledServices.length > 1) {
      const missingSubdir = enabledServices.filter(s => !s.subdirectory?.trim());
      if (missingSubdir.length > 0) {
        notify(`⚠️ Multi-port mode requires a subdirectory path for each service. Missing for: ${missingSubdir.map(s => s.label).join(', ')}`, 'warning');
        return;
      }
    }

    setIsStarting(true);
    try {
      // Auto-save first
      await apiSaveTunnelConfig(config);

      const res = await apiStartTunnel({
        mode: config.mode,
        token: config.token,
        vanityName: config.vanityName,
        basicAuthEnabled: config.basicAuthEnabled,
        basicAuthUser: config.basicAuthUser,
        basicAuthPass: config.basicAuthPass,
        targetServices: config.targetServices,
      });

      if (res?.status) {
        setStatus(res.status);
      }
      const svcCount = enabledServices.length;
      notify(`🚀 Tunnel started! ${svcCount > 1 ? `${svcCount} services exposed` : ''} ${res.status.publicUrl || ''}`, 'success');
    } catch (err: any) {
      notify(`❌ Failed to start tunnel: ${err.message}`, 'error');
      // Refresh status in case of error
      apiGetTunnelStatus().then(r => r && setStatus((r as any).status || r)).catch(() => {});
    } finally {
      setIsStarting(false);
    }
  };

  // 4. Stop Tunnel
  const handleStop = async () => {
    setIsStopping(true);
    try {
      const res = await apiStopTunnel();
      if (res?.status) {
        setStatus(res.status);
      }
      notify('🛑 Mobile Tunnel disconnected.', 'info');
    } catch (err: any) {
      notify(`❌ Error stopping tunnel: ${err.message}`, 'error');
    } finally {
      setIsStopping(false);
    }
  };

  // 5. Install Zrok Binary
  const handleInstallBinary = async () => {
    setIsInstallingBinary(true);
    notify('⏳ Downloading official Zrok CLI binary from GitHub releases (~30MB)...', 'info');
    try {
      const res = await apiInstallZrokBinary();
      notify(`✅ Zrok CLI installed successfully! (${res.version || 'v0.4.45'})`, 'success');
      loadData();
    } catch (err: any) {
      notify(`❌ Failed to install Zrok CLI: ${err.message}`, 'error');
    } finally {
      setIsInstallingBinary(false);
    }
  };

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    if (id === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedSnippet(id);
      setTimeout(() => setCopiedSnippet(null), 2000);
    }
  };

  // Multi-port target service management
  const handleToggleTargetService = (id: string) => {
    const updated = config.targetServices.map(s => {
      if (s.id === id) return { ...s, enabled: !s.enabled };
      return s;
    });
    setConfig({ ...config, targetServices: updated });
  };

  const handleSetRootFallback = (id: string) => {
    const updated = config.targetServices.map(s => ({
      ...s,
      isRootFallback: s.id === id,
    }));
    setConfig({ ...config, targetServices: updated });
  };

  const handleUpdateSubdirectory = (id: string, value: string) => {
    const sanitized = value.toLowerCase().replace(/[^a-z0-9-_]/g, '');
    const updated = config.targetServices.map(s => {
      if (s.id === id) return { ...s, subdirectory: sanitized };
      return s;
    });
    setConfig({ ...config, targetServices: updated });
  };

  const handleUpdatePort = (id: string, value: string) => {
    const portNum = parseInt(value, 10);
    if (isNaN(portNum)) return;
    const updated = config.targetServices.map(s => {
      if (s.id === id) return { ...s, port: portNum };
      return s;
    });
    setConfig({ ...config, targetServices: updated });
  };

  const handleAddCustomTarget = () => {
    const portNum = parseInt(newTargetPort, 10);
    if (!newTargetLabel.trim() || isNaN(portNum) || portNum <= 0 || portNum > 65535) {
      notify('⚠️ Please provide a valid service name and port number (1-65535).', 'warning');
      return;
    }

    const subdirValue = (newTargetSubdir.trim() || newTargetLabel.trim()).toLowerCase().replace(/[^a-z0-9-_]/g, '');

    const newTarget: TunnelTargetService = {
      id: `custom-${Date.now().toString().slice(-4)}`,
      label: newTargetLabel.trim(),
      port: portNum,
      enabled: true,
      subdirectory: subdirValue,
      description: `Custom local service on port ${portNum}`,
    };

    const updated = [...config.targetServices, newTarget];
    setConfig({ ...config, targetServices: updated });
    setNewTargetLabel('');
    setNewTargetPort('');
    setNewTargetSubdir('');
    setIsAddingTarget(false);
    notify(`✅ Added target service: ${newTarget.label} (Port ${portNum}) at /${subdirValue}`, 'success');
  };

  const handleDeleteTarget = (id: string) => {
    const target = config.targetServices.find(s => s.id === id);
    if (target?.isStationHub) {
      notify('⚠️ Cannot remove primary Station Hub target.', 'warning');
      return;
    }
    const updated = config.targetServices.filter(s => s.id !== id);
    setConfig({ ...config, targetServices: updated });
  };

  const handleDetectPort = () => {
    const port = Number(window.location.port) || 3000;
    const updated = config.targetServices.map(s => {
      if (s.isStationHub || s.id === 'station-hub') {
        return { ...s, port };
      }
      return s;
    });
    setConfig({ ...config, targetServices: updated });
    notify(`🔍 Detected active Station Hub port: ${port}`, 'info');
  };

  const formatBinaryPath = (fullPath?: string) => {
    if (!fullPath) return '\\station-hub\\bin\\zrok.exe';
    const basename = fullPath.split(/[\\/]/).pop() || 'zrok.exe';
    return `\\station-hub\\bin\\${basename}`;
  };

  // Allowed hosts handlers
  const handleToggleAllowAllHosts = async () => {
    const nextVal = !allowAllHosts;
    setAllowAllHosts(nextVal);
    try {
      await apiSaveAllowedHosts({
        allowAll: nextVal,
        hosts: allowedHostsList,
      });
      notify(nextVal ? '🔓 Allow All Hosts enabled (wildcard bypass active)' : '🔒 Strict Allowed Hosts enforcement enabled', 'info');
    } catch (err: any) {
      notify(`Failed to update allowed hosts: ${err.message}`, 'error');
    }
  };

  const handleAddAllowedHost = async (hostToAdd?: string) => {
    const raw = (hostToAdd !== undefined ? hostToAdd : newHostInput).trim();
    if (!raw) return;

    const cleanHost = raw.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
    if (!cleanHost) return;

    if (allowedHostsList.includes(cleanHost)) {
      notify(`Host "${cleanHost}" is already in the allowed list`, 'info');
      setNewHostInput('');
      return;
    }

    const updatedList = [...allowedHostsList, cleanHost];
    setAllowedHostsList(updatedList);
    setNewHostInput('');

    setIsSavingAllowedHosts(true);
    try {
      await apiSaveAllowedHosts({
        allowAll: allowAllHosts,
        hosts: updatedList,
      });
      notify(`✅ Added "${cleanHost}" to allowed hosts`, 'success');
    } catch (err: any) {
      notify(`Error saving allowed hosts: ${err.message}`, 'error');
    } finally {
      setIsSavingAllowedHosts(false);
    }
  };

  const handleStartEditHost = (index: number, currentHost: string) => {
    setEditingHostIndex(index);
    setEditingHostValue(currentHost);
  };

  const handleSaveEditHost = async (index: number) => {
    const cleanHost = editingHostValue.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
    if (!cleanHost) {
      notify('Host cannot be empty', 'warning');
      return;
    }

    const updatedList = [...allowedHostsList];
    updatedList[index] = cleanHost;
    setAllowedHostsList(updatedList);
    setEditingHostIndex(null);
    setEditingHostValue('');

    setIsSavingAllowedHosts(true);
    try {
      await apiSaveAllowedHosts({
        allowAll: allowAllHosts,
        hosts: updatedList,
      });
      notify(`✅ Updated host to "${cleanHost}"`, 'success');
    } catch (err: any) {
      notify(`Error saving host: ${err.message}`, 'error');
    } finally {
      setIsSavingAllowedHosts(false);
    }
  };

  const handleDeleteAllowedHost = async (index: number) => {
    const hostToRemove = allowedHostsList[index];
    const updatedList = allowedHostsList.filter((_, i) => i !== index);
    setAllowedHostsList(updatedList);
    if (editingHostIndex === index) {
      setEditingHostIndex(null);
      setEditingHostValue('');
    }

    setIsSavingAllowedHosts(true);
    try {
      await apiSaveAllowedHosts({
        allowAll: allowAllHosts,
        hosts: updatedList,
      });
      notify(`🗑️ Removed "${hostToRemove}" from allowed hosts`, 'info');
    } catch (err: any) {
      notify(`Error removing host: ${err.message}`, 'error');
    } finally {
      setIsSavingAllowedHosts(false);
    }
  };

  const enabledServices = config.targetServices.filter(s => s.enabled);
  const isMultiPort = enabledServices.length > 1;
  const primaryService = enabledServices.find(s => s.isRootFallback) || enabledServices[0] || config.targetServices[0];
  const activePort = primaryService ? primaryService.port : 3000;
  const isV2 = status.version ? !status.version.startsWith('v0.') : true;
  const domainSuffix = isV2 ? 'shares.zrok.io' : 'share.zrok.io';
  const previewUrl = config.vanityName.trim()
    ? `https://${config.vanityName.trim()}.${domainSuffix}`
    : `https://[vanity].${domainSuffix}`;

  return (
    <div className="space-y-5 pb-6">
      {/* 1. Header Banner & Quick Zrok Links */}
      <div className="p-4 rounded-xl border border-indigo-500/20 bg-gradient-to-r from-indigo-50/50 via-purple-50/30 to-blue-50/40 dark:from-indigo-950/20 dark:via-purple-950/10 dark:to-blue-950/20">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/20">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm text-[#37352f] dark:text-[#e6e6e5]">
                  Mobile Remote Access Tunnel (Native Zrok)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  Docker-Free • Multi-Port • Zero Cost
                </span>
              </div>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-0.5">
                Expose your Station Hub and other local services to your mobile phone securely. Toggle multiple services on/off — each gets its own subdirectory path.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <a
              href="https://myzrok.io"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
              title="Open Zrok Web Console to create an account or get your enable token"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Get Free Token (myzrok.io)</span>
            </a>
            <a
              href="https://docs.zrok.io"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-[#252525] text-xs text-[#787774] dark:text-[#9b9a97] transition-colors"
              title="View official Zrok Documentation"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Docs</span>
            </a>
          </div>
        </div>
      </div>

      {/* 2. Zrok CLI Binary Status Card */}
      <div className="p-3.5 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            status.binaryInstalled
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 border border-emerald-300 dark:border-emerald-800'
              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 border border-amber-300 dark:border-amber-800'
          }`}>
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                {status.binaryInstalled ? 'Zrok CLI Binary Ready' : 'Zrok CLI Not Installed'}
              </span>
              {status.version && (
                <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-neutral-200 dark:bg-neutral-800 text-[#787774]">
                  {status.version}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-0.5">
              {status.binaryInstalled
                ? (
                  <>
                    Located at <code className="font-mono font-semibold text-neutral-800 dark:text-neutral-200 bg-neutral-200/60 dark:bg-neutral-800 px-1 py-0.2 rounded">{formatBinaryPath(status.binaryPath)}</code>. Single portable binary (~30MB), runs with zero background Docker services.
                  </>
                )
                : 'Zrok requires a single standalone executable. Click "Install Zrok CLI" to download and configure automatically.'}
            </p>
          </div>
        </div>

        {!status.binaryInstalled && (
          <button
            onClick={handleInstallBinary}
            disabled={isInstallingBinary}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            {isInstallingBinary ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Downloading Zrok...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Install Zrok CLI (1-Click)</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* 3. Live Tunnel Controls & Status Card */}
      <div className={`p-4 rounded-xl border transition-all ${
        status.isRunning
          ? 'border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/10 shadow-sm'
          : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818]'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${
                status.isRunning
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-neutral-400'
              }`} />
              <span className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                {status.isRunning ? 'Tunnel Active & Connected' : 'Tunnel Stopped'}
              </span>
              {status.isRunning && status.isMultiPort && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                  Multi-Port Caddy
                </span>
              )}
              {status.isRunning && status.startedAt && (
                <span className="text-[10px] text-[#787774] font-mono">
                  (Started {status.startedAt})
                </span>
              )}
            </div>

            <p className="text-xs text-[#787774] dark:text-[#9b9a97]">
              {status.isRunning
                ? `Exposing ${status.targetServiceLabel || 'Station Hub'} via secure Zrok cloud proxy.`
                : `Click "Start Tunnel" to establish an outbound encrypted connection. ${enabledServices.length} service${enabledServices.length !== 1 ? 's' : ''} will be exposed${isMultiPort ? ' via subdirectory routing' : ''}.`}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {status.isRunning ? (
              <button
                onClick={handleStop}
                disabled={isStopping}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                {isStopping ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Square className="w-4 h-4 fill-white" />}
                <span>Stop Tunnel</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleStart}
                  disabled={isStarting || !status.binaryInstalled}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {isStarting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-white" />}
                  <span>Start Mobile Tunnel</span>
                </button>
                <button
                  onClick={handleStop}
                  disabled={isStopping}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e3e2e0] dark:border-[#333] hover:bg-red-50 dark:hover:bg-red-950/30 text-neutral-600 hover:text-red-600 dark:text-neutral-300 dark:hover:text-red-400 text-xs font-semibold transition-colors cursor-pointer"
                  title="Stop any background zrok processes and release shares"
                >
                  {isStopping ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5 text-red-500" />}
                  <span>Stop / Release</span>
                </button>
              </div>
            )}

            <button
              onClick={() => {
                loadData();
                notify('🔄 Tunnel status refreshed', 'info');
              }}
              className="p-2 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-[#252525] text-[#787774] hover:text-[#37352f] dark:hover:text-white transition-colors cursor-pointer"
              title="Refresh status"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Public URL Display & QR Code — Multi-port aware */}
        {status.isRunning && status.publicUrl && (
          <div className="mt-4 pt-4 border-t border-emerald-500/20">
            {/* Main URL + QR Code */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white/80 dark:bg-[#1f1f1f]/80 p-3.5 rounded-lg border border-emerald-500/30">
              <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
                {/* QR Code */}
                <div className="p-1 rounded-lg bg-white border border-neutral-200 dark:border-neutral-700 shrink-0 shadow-2xs">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=84x84&margin=2&data=${encodeURIComponent(status.publicUrl)}`}
                    alt="Mobile Access QR Code"
                    className="w-16 h-16 rounded"
                    loading="lazy"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <Smartphone className="w-3 h-3" />
                    <span>{status.isMultiPort ? 'Base URL (Subdirectory Routing Active)' : 'Public Mobile URL (Scan or Tap to Open)'}</span>
                  </div>
                  <div className="font-mono text-sm font-bold text-neutral-900 dark:text-white truncate select-all">
                    {status.publicUrl}
                  </div>
                  <div className="text-[11px] text-[#787774] mt-0.5 flex items-center gap-2 flex-wrap">
                    {status.isMultiPort ? (
                      <span>{status.enabledServices?.length || 0} services exposed via subdirectory paths</span>
                    ) : (
                      <span>Routing to: <strong>http://localhost:{status.targetPort}</strong></span>
                    )}
                    {config.basicAuthEnabled && (
                      <span className="inline-flex items-center gap-0.5 text-indigo-600 dark:text-indigo-400 font-semibold">
                        <Lock className="w-2.5 h-2.5" /> Basic Auth Protected
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  onClick={() => handleCopy(status.publicUrl!, 'url')}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? 'Copied!' : 'Copy Link'}</span>
                </button>
                <a
                  href={status.publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open URL</span>
                </a>
              </div>
            </div>

            {/* Per-service URL list for multi-port mode */}
            {status.isMultiPort && status.enabledServices && status.enabledServices.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="text-[10px] uppercase font-bold tracking-wider text-purple-600 dark:text-purple-400 flex items-center gap-1 px-1">
                  <Layers className="w-3 h-3" />
                  <span>Active Service Endpoints</span>
                </div>
                <div className="divide-y divide-[#f1f1ef] dark:divide-[#282828] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-lg overflow-hidden">
                  {status.enabledServices.map(svc => (
                    <div key={svc.id} className="flex items-center justify-between gap-2 px-3 py-2 bg-white/60 dark:bg-[#1a1a1a]/60">
                      <div className="flex items-center gap-2 min-w-0">
                        <Smartphone className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] truncate">{svc.label}</span>
                        <span className="font-mono text-[10px] text-[#787774] shrink-0">Port {svc.port}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {svc.url && (
                          <>
                            <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold truncate max-w-[240px]">{svc.url}</span>
                            <button
                              onClick={() => handleCopy(svc.url!, `svc-${svc.id}`)}
                              className="p-0.5 rounded text-[#787774] hover:text-[#37352f] dark:hover:text-white"
                              title="Copy service URL"
                            >
                              {copiedSnippet === `svc-${svc.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live Logs Collapsible */}
        {status.lastLogs && status.lastLogs.length > 0 && (
          <div className="mt-3">
            <button
              onClick={() => setShowLogs(!showLogs)}
              className="text-[11px] font-medium text-[#787774] hover:text-[#37352f] dark:hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {showLogs ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              <span>{showLogs ? 'Hide Console Logs' : `View Live Tunnel Output (${status.lastLogs.length} lines)`}</span>
            </button>

            {showLogs && (
              <div className="mt-2 p-3 rounded-lg bg-neutral-900 text-neutral-200 font-mono text-[11px] max-h-40 overflow-y-auto leading-relaxed border border-neutral-800">
                {status.lastLogs.map((line, idx) => (
                  <div key={idx} className="whitespace-pre-wrap break-all">{line}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Tunnel Mode Selection */}
      <div className="space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-[#787774]">
          Tunnel Execution Mode
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Mode 1: Persistent Mode (Recommended) */}
          <div
            onClick={() => setConfig({ ...config, mode: 'persistent' })}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
              config.mode === 'persistent'
                ? 'border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-xs'
                : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] hover:border-neutral-300 dark:hover:border-neutral-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className={`w-4 h-4 ${config.mode === 'persistent' ? 'text-indigo-600' : 'text-[#787774]'}`} />
                <span className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                  Persistent Vanity Mode (Recommended)
                </span>
              </div>
              <input
                type="radio"
                checked={config.mode === 'persistent'}
                onChange={() => setConfig({ ...config, mode: 'persistent' })}
                className="text-indigo-600"
              />
            </div>
            <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-1.5 leading-relaxed">
              Maintains your permanent vanity subdomain (e.g. <strong>{config.vanityName || 'bongangubo'}.share.zrok.io</strong>). Ideal for permanent mobile phone bookmarks and home-screen apps.
            </p>
          </div>

          {/* Mode 2: Quick Share Mode */}
          <div
            onClick={() => setConfig({ ...config, mode: 'quick' })}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
              config.mode === 'quick'
                ? 'border-indigo-600 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-xs'
                : 'border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] hover:border-neutral-300 dark:hover:border-neutral-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className={`w-4 h-4 ${config.mode === 'quick' ? 'text-indigo-600' : 'text-[#787774]'}`} />
                <span className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                  Quick / Ephemeral Share Mode
                </span>
              </div>
              <input
                type="radio"
                checked={config.mode === 'quick'}
                onChange={() => setConfig({ ...config, mode: 'quick' })}
                className="text-indigo-600"
              />
            </div>
            <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] mt-1.5 leading-relaxed">
              Generates a dynamic random public URL on demand without saving a permanent vanity reservation. Great for temporary reviews.
            </p>
          </div>
        </div>
      </div>

      {/* 5. Account Credentials & Vanity Configuration */}
      <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-indigo-500" />
            <h4 className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
              Zrok Account & Vanity Credentials
            </h4>
          </div>
          <span className="text-[11px] text-[#787774]">Saved in active workspace</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Field: Enable Token */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1">
                <span>Zrok Enable Token</span>
                <span className="text-red-500">*</span>
              </label>
              <a
                href="https://myzrok.io"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-indigo-600 hover:underline flex items-center gap-0.5"
              >
                <span>Find token on myzrok.io</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
            <div className="relative">
              <input
                type={showToken ? 'text' : 'password'}
                value={config.token}
                onChange={(e) => setConfig({ ...config, token: e.target.value })}
                placeholder="e.g. noWDIamaRM3R"
                className="w-full px-3 py-2 pr-10 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#787774] hover:text-[#37352f] dark:hover:text-white"
                title={showToken ? 'Hide token' : 'Show token'}
              >
                {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <p className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
              Authorizes your PC with your free Zrok tenant. Only needs to be enabled once.
            </p>
          </div>

          {/* Field: Vanity Subdomain */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] flex items-center gap-1">
              <span>Vanity Subdomain Name</span>
              {config.mode === 'persistent' && <span className="text-red-500">*</span>}
            </label>
            <div className="flex items-center rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500/20">
              <span className="px-2.5 py-2 text-[11px] text-[#787774] font-mono bg-neutral-50 dark:bg-neutral-800 border-r border-[#e3e2e0] dark:border-[#333]">
                https://
              </span>
              <input
                type="text"
                value={config.vanityName}
                onChange={(e) => setConfig({ ...config, vanityName: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                placeholder="bongangubo"
                className="flex-1 px-2.5 py-2 text-xs font-mono bg-transparent focus:outline-hidden"
              />
              <span className="px-2.5 py-2 text-[11px] text-[#787774] font-mono bg-neutral-50 dark:bg-neutral-800 border-l border-[#e3e2e0] dark:border-[#333]">
                .{domainSuffix}
              </span>
            </div>
            <p className="text-[10px] text-[#787774] dark:text-[#9b9a97]">
              Your permanent public URL will be: <strong className="text-indigo-600 dark:text-indigo-400 font-mono">{previewUrl}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* 6. HTTP Basic Authentication Shield */}
      <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h4 className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                Edge HTTP Basic Authentication (Security Shield)
              </h4>
              <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Instructs the Zrok edge proxy to demand credentials before forwarding traffic to your computer.
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={config.basicAuthEnabled}
              onChange={(e) => setConfig({ ...config, basicAuthEnabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-hidden rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-neutral-600 peer-checked:bg-emerald-600"></div>
          </label>
        </div>

        {config.basicAuthEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#e3e2e0] dark:border-[#2e2e2e]">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                Mobile Username
              </label>
              <input
                type="text"
                value={config.basicAuthUser}
                onChange={(e) => setConfig({ ...config, basicAuthUser: e.target.value })}
                placeholder="station"
                className="w-full px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#37352f] dark:text-[#e6e6e5]">
                Mobile Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={config.basicAuthPass}
                  onChange={(e) => setConfig({ ...config, basicAuthPass: e.target.value })}
                  placeholder="Enter a secure PIN or password"
                  className="w-full px-3 py-1.5 pr-9 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#787774] hover:text-[#37352f] dark:hover:text-white"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 7. Multi-Port Target Services Manager — TOGGLE SWITCHES & SUBDIRECTORY PATHS */}
      <div className="p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fbfbfa] dark:bg-[#181818] space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-600" />
            <div>
              <h4 className="font-bold text-xs text-[#37352f] dark:text-[#e6e6e5]">
                Local Port Targets (Multi-Service Router)
              </h4>
              <p className="text-[11px] text-[#787774] dark:text-[#9b9a97]">
                Toggle services on/off. Each enabled service gets its own subdirectory path (e.g. <strong className="font-mono text-indigo-600 dark:text-indigo-400">/{enabledServices[0]?.subdirectory || 'stationhub'}</strong>).
                {isMultiPort && (
                  <span className="ml-1 text-purple-600 dark:text-purple-400 font-semibold">Multi-port Caddy routing active.</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDetectPort}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#e3e2e0] dark:border-[#333] hover:bg-neutral-100 dark:hover:bg-[#252525] text-xs text-[#787774] transition-colors cursor-pointer"
              title="Detect active Station Hub port from browser URL"
            >
              <Laptop className="w-3.5 h-3.5 text-blue-500" />
              <span>Auto-Detect Port</span>
            </button>
            <button
              onClick={() => setIsAddingTarget(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Service</span>
            </button>
          </div>
        </div>

        {/* Mode indicator */}
        <div className={`px-3 py-2 rounded-lg text-[11px] flex items-center gap-2 ${
          isMultiPort
            ? 'bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 text-purple-700 dark:text-purple-300'
            : 'bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300'
        }`}>
          <Info className="w-3.5 h-3.5 shrink-0" />
          {isMultiPort ? (
            <span><strong>Multi-port mode:</strong> {enabledServices.length} services enabled. Each gets a subdirectory path. Zrok Caddy backend will route <code className="font-mono bg-purple-100 dark:bg-purple-900/50 px-1 rounded">/{'{subdirectory}'}/...</code> → <code className="font-mono bg-purple-100 dark:bg-purple-900/50 px-1 rounded">localhost:{'{port}'}</code></span>
          ) : (
            <span><strong>Single-port mode:</strong> {enabledServices.length === 1 ? `Direct proxy to ${enabledServices[0].label} (Port ${enabledServices[0].port})` : 'Enable at least one service to start the tunnel'}. No Caddyfile needed.</span>
          )}
        </div>

        {/* Inline Add Custom Service Row */}
        {isAddingTarget && (
          <div className="p-3 rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-2.5">
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <input
                type="text"
                value={newTargetLabel}
                onChange={(e) => setNewTargetLabel(e.target.value)}
                placeholder="Service Name (e.g. ERPNext)"
                className="flex-1 px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-xs focus:outline-hidden"
              />
              <input
                type="number"
                value={newTargetPort}
                onChange={(e) => setNewTargetPort(e.target.value)}
                placeholder="Port (e.g. 8080)"
                className="w-24 px-3 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] text-xs font-mono focus:outline-hidden"
              />
              <div className="flex items-center rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-white dark:bg-[#202020] overflow-hidden">
                <span className="px-2 py-1.5 text-[11px] text-[#787774] font-mono bg-neutral-50 dark:bg-neutral-800 border-r border-[#e3e2e0] dark:border-[#333]">/</span>
                <input
                  type="text"
                  value={newTargetSubdir}
                  onChange={(e) => setNewTargetSubdir(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''))}
                  placeholder="subdirectory"
                  className="w-28 px-2 py-1.5 text-xs font-mono bg-transparent focus:outline-hidden"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 justify-end">
              <button
                onClick={handleAddCustomTarget}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                Add Service
              </button>
              <button
                onClick={() => { setIsAddingTarget(false); setNewTargetLabel(''); setNewTargetPort(''); setNewTargetSubdir(''); }}
                className="px-2.5 py-1.5 rounded-lg border border-[#e3e2e0] dark:border-[#333] text-xs hover:bg-neutral-100 dark:hover:bg-[#252525] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Service List — Toggle Switches with Subdirectory Paths */}
        <div className="divide-y divide-[#f1f1ef] dark:divide-[#282828] border border-[#e3e2e0] dark:border-[#2e2e2e] rounded-xl overflow-hidden bg-white dark:bg-[#1a1a1a]">
          {config.targetServices.map(service => {
            const isEnabled = service.enabled;
            const isRoot = service.isRootFallback;
            const serviceUrl = config.vanityName.trim() && service.subdirectory
              ? `${previewUrl}/${service.subdirectory}`
              : '';

            return (
              <div
                key={service.id}
                className={`p-3.5 transition-colors ${
                  isEnabled
                    ? 'bg-white dark:bg-[#1a1a1a]'
                    : 'bg-neutral-50/80 dark:bg-[#151515] opacity-60'
                }`}
              >
                {/* Row 1: Toggle + Label + Port + Badges */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Toggle Switch */}
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => handleToggleTargetService(service.id)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-hidden rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-neutral-600 peer-checked:bg-emerald-600"></div>
                    </label>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-[#37352f] dark:text-[#e6e6e5]">
                          {service.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded font-mono text-[10px] bg-neutral-100 dark:bg-neutral-800 text-[#787774]">
                          Port {service.port}
                        </span>
                        {service.isStationHub && (
                          <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                            Primary App
                          </span>
                        )}
                        {isRoot && isEnabled && (
                          <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5" /> Root Fallback
                          </span>
                        )}
                      </div>
                      {service.description && (
                        <p className="text-[11px] text-[#787774] dark:text-[#9b9a97] truncate mt-0.5">
                          {service.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Root Fallback Toggle — only show when multi-port */}
                    {isMultiPort && isEnabled && !isRoot && (
                      <button
                        onClick={() => handleSetRootFallback(service.id)}
                        className="text-[10px] text-[#787774] hover:text-amber-600 px-1.5 py-0.5 rounded border border-transparent hover:border-amber-200 dark:hover:border-amber-800 transition-colors cursor-pointer"
                        title="Set as root fallback (handles / path)"
                      >
                        Set as /
                      </button>
                    )}
                    {!service.isStationHub && (
                      <button
                        onClick={() => handleDeleteTarget(service.id)}
                        className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        title="Delete target"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 2: Subdirectory Path + Port Edit (only when enabled) */}
                {isEnabled && (
                  <div className="mt-2.5 ml-12 flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
                    {/* Subdirectory Input */}
                    <div className="flex items-center rounded-lg border border-[#e3e2e0] dark:border-[#333] bg-neutral-50 dark:bg-[#202020] overflow-hidden text-xs">
                      <span className="px-2 py-1.5 text-[11px] text-[#787774] font-mono bg-neutral-100 dark:bg-neutral-800 border-r border-[#e3e2e0] dark:border-[#333]">
                        /
                      </span>
                      <input
                        type="text"
                        value={service.subdirectory || ''}
                        onChange={(e) => handleUpdateSubdirectory(service.id, e.target.value)}
                        placeholder="subdirectory"
                        className="w-28 px-2 py-1.5 font-mono bg-transparent focus:outline-hidden text-xs"
                      />
                      <span className="px-2 py-1.5 text-[11px] text-[#787774] font-mono bg-neutral-100 dark:bg-neutral-800 border-l border-[#e3e2e0] dark:border-[#333]">
                        →
                      </span>
                      <span className="px-2 py-1.5 text-[11px] text-[#787774] font-mono">
                        localhost:
                      </span>
                      <input
                        type="number"
                        value={service.port}
                        onChange={(e) => handleUpdatePort(service.id, e.target.value)}
                        className="w-16 px-1 py-1.5 font-mono bg-transparent focus:outline-hidden text-xs text-right"
                      />
                    </div>

                    {/* Live URL Preview & Quick Actions */}
                    {serviceUrl && (
                      <div className="flex items-center gap-1.5 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 px-2.5 py-1 rounded-lg">
                        <Smartphone className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <a
                          href={serviceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400 hover:underline truncate max-w-[280px] flex items-center gap-1"
                          title={`Open ${service.label} in new tab`}
                        >
                          <span>{serviceUrl}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-70 hover:opacity-100" />
                        </a>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopy(serviceUrl, `svc-${service.id}`);
                          }}
                          className="p-1 rounded text-[#787774] hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer ml-0.5"
                          title="Quick Copy Link"
                        >
                          {copiedSnippet === `svc-${service.id}` ? (
                            <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
                              <Check className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Copied!</span>
                            </span>
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    )}

                    {isRoot && isMultiPort && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">
                        + handles /
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 7.5 Allowed Hosts & Vite Security */}
      <div className="rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-white dark:bg-[#1f1f1f] p-5 shadow-xs">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#f0efed] dark:border-[#2e2e2e]">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-[#37352f] dark:text-[#e6e6e5]">
                  Allowed Hosts & Remote Security
                </h4>
                {allowAllHosts ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                    <Unlock className="w-2.5 h-2.5" /> All Hosts Allowed (Wildcard)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" /> Whitelist Only ({allowedHostsList.length})
                  </span>
                )}
              </div>
              <p className="text-xs text-[#787774] dark:text-[#9b9a97] mt-1">
                Vite 6 enforces strict Host-Header security (<code className="text-[11px] font-mono bg-neutral-100 dark:bg-neutral-800 px-1 py-0.5 rounded">server.allowedHosts</code>). 
                When accessing via public Zrok tunnels (e.g. <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{config.vanityName ? `${config.vanityName}.shares.zrok.io` : 'bongangubo.shares.zrok.io'}</span>), 
                the domain must be permitted to prevent "Blocked request" errors.
              </p>
            </div>
          </div>

          {/* Master Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAllowAllHosts}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                allowAllHosts
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-[#787774] hover:text-[#37352f] dark:hover:text-white'
              }`}
              title="Toggle between Wildcard Bypass (allow all) and Strict Host Whitelist"
            >
              {allowAllHosts ? <ToggleRight className="w-5 h-5 text-emerald-600" /> : <ToggleLeft className="w-5 h-5 text-neutral-400" />}
              <span>{allowAllHosts ? 'Allow All: Active' : 'Allow All: Off'}</span>
            </button>
          </div>
        </div>

        {/* Informational Alert */}
        {allowAllHosts ? (
          <div className="my-4 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300">
            <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <span className="font-semibold">Automatic Tunnel Access Active: </span>
              All incoming tunnel host headers (including <code className="font-mono px-1 py-0.5 rounded bg-white/80 dark:bg-black/40">*.shares.zrok.io</code>, <code className="font-mono px-1 py-0.5 rounded bg-white/80 dark:bg-black/40">bongangubo.shares.zrok.io</code>, and mobile proxies) are permitted dynamically without manual approval. You can also define specific hosts below for strict enforcement.
            </div>
          </div>
        ) : (
          <div className="my-4 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0">
              <span className="font-semibold">Strict Whitelist Mode: </span>
              Only requests matching the exact hosts or wildcard suffixes (<code className="font-mono px-1 py-0.5 rounded bg-white/80 dark:bg-black/40">.shares.zrok.io</code>) listed below will be served by Vite.
            </div>
          </div>
        )}

        {/* Quick Add Suggestions */}
        <div className="mb-3 flex items-center gap-2 flex-wrap">
          <span className="text-[11px] font-medium text-[#787774] dark:text-[#9b9a97]">Quick add:</span>
          {config.vanityName && !allowedHostsList.includes(`${config.vanityName}.shares.zrok.io`) && (
            <button
              type="button"
              onClick={() => handleAddAllowedHost(`${config.vanityName}.shares.zrok.io`)}
              className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-indigo-600 dark:text-indigo-400 border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> {config.vanityName}.shares.zrok.io
            </button>
          )}
          {!allowedHostsList.includes('bongangubo.shares.zrok.io') && (
            <button
              type="button"
              onClick={() => handleAddAllowedHost('bongangubo.shares.zrok.io')}
              className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-indigo-600 dark:text-indigo-400 border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> bongangubo.shares.zrok.io
            </button>
          )}
          {!allowedHostsList.includes('.shares.zrok.io') && (
            <button
              type="button"
              onClick={() => handleAddAllowedHost('.shares.zrok.io')}
              className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-[#37352f] dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> .shares.zrok.io (All Zrok Shares)
            </button>
          )}
        </div>

        {/* Allowed Hosts List */}
        <div className="border border-[#e3e2e0] dark:border-[#333] rounded-xl overflow-hidden divide-y divide-[#f0efed] dark:divide-[#2e2e2e]">
          {allowedHostsList.length === 0 ? (
            <div className="p-4 text-center text-xs text-[#787774] dark:text-[#9b9a97]">
              No custom hosts configured. Defaulting to local loopback and all Zrok shares.
            </div>
          ) : (
            allowedHostsList.map((host, idx) => {
              const isEditing = editingHostIndex === idx;
              const isWildcard = host.startsWith('.');
              const isCurrentVanity = (config.vanityName && host.includes(config.vanityName)) || host === 'bongangubo.shares.zrok.io';

              return (
                <div
                  key={`${host}-${idx}`}
                  className="flex items-center justify-between px-3.5 py-2.5 hover:bg-neutral-50/80 dark:hover:bg-neutral-900/40 transition-colors gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Globe className="w-4 h-4 text-[#787774] dark:text-[#9b9a97] shrink-0" />
                    
                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1 max-w-md">
                        <input
                          type="text"
                          value={editingHostValue}
                          onChange={(e) => setEditingHostValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEditHost(idx);
                            if (e.key === 'Escape') {
                              setEditingHostIndex(null);
                              setEditingHostValue('');
                            }
                          }}
                          className="flex-1 px-2.5 py-1 text-xs font-mono rounded-lg border border-indigo-400 bg-white dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] focus:outline-hidden"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditHost(idx)}
                          className="p-1 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                          title="Save Host"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHostIndex(null);
                            setEditingHostValue('');
                          }}
                          className="p-1 rounded-md text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-[#37352f] dark:text-[#e6e6e5] select-all">
                          {host}
                        </span>
                        {isWildcard && (
                          <span className="text-[10px] font-semibold text-purple-600 bg-purple-50 dark:bg-purple-950/60 px-1.5 py-0.5 rounded">
                            Wildcard Subdomain
                          </span>
                        )}
                        {isCurrentVanity && (
                          <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded">
                            Vanity Target
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditHost(idx, host)}
                        className="p-1.5 rounded-lg text-[#787774] hover:text-[#37352f] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                        title="Edit Host"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAllowedHost(idx)}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        title="Delete Host"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add New Host Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAddAllowedHost();
          }}
          className="mt-3 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <input
              type="text"
              value={newHostInput}
              onChange={(e) => setNewHostInput(e.target.value)}
              placeholder="e.g. bongangubo.shares.zrok.io or .shares.zrok.io"
              className="w-full pl-3 pr-8 py-2 text-xs font-mono rounded-xl border border-[#e3e2e0] dark:border-[#333] bg-neutral-50 dark:bg-[#181818] text-[#37352f] dark:text-[#e6e6e5] focus:outline-hidden focus:border-indigo-500 transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={!newHostInput.trim() || isSavingAllowedHosts}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            {isSavingAllowedHosts ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Add Host</span>
          </button>
        </form>
      </div>

      {/* 8. Save Action Bar */}
      <div className="flex items-center justify-between p-4 rounded-xl border border-[#e3e2e0] dark:border-[#2e2e2e] bg-[#fafaf9] dark:bg-[#181818]">
        <div className="text-xs text-[#787774] dark:text-[#9b9a97]">
          Preferences are saved to <code className="font-mono text-neutral-800 dark:text-neutral-200">.tasks/tunnel.json</code>.
        </div>
        <button
          onClick={() => handleSave()}
          disabled={isSaving}
          className="px-4 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          <span>Save Tunnel Settings</span>
        </button>
      </div>
    </div>
  );
};
