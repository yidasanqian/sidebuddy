import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { generateText } from "ai";
import { Check, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { KeyStorage, ProviderProfile, ProviderProtocol } from "../../types/chat";
import { isTimeoutError, providerErrorMessage, providerErrorStatus } from "../../lib/ai/errors";
import { fetchProviderModels, type ProviderModel } from "../../lib/ai/models";
import { createLanguageModel } from "../../lib/ai/provider";
import { DEFAULT_BASE_URLS, PROTOCOL_LABELS } from "../../lib/ai/protocols";
import { getModelLabel, getProfileModels } from "../../lib/ai/selection";
import { validateApiUrl } from "../../lib/ai/url";
import { requestHostPermission } from "../../lib/permissions";
import { getSecretForProfile, saveSecret } from "../../lib/storage/secrets";
import { upsertProfile } from "../../lib/storage/profiles";
import { cn, createId } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input, Label, Textarea } from "../ui/input";
import { SelectField } from "../ui/select-field";
import { Spinner } from "../ui/spinner";

const PRESETS = [
  {
    id: "openai",
    name: "OpenAI",
    protocol: "openai",
    baseUrl: DEFAULT_BASE_URLS.openai,
    model: "gpt-4.1-mini",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    protocol: "anthropic",
    baseUrl: DEFAULT_BASE_URLS.anthropic,
    model: "claude-sonnet-4-5",
  },
  {
    id: "google",
    name: "Gemini",
    protocol: "google",
    baseUrl: DEFAULT_BASE_URLS.google,
    model: "gemini-2.5-flash",
  },
] as const;

const CONNECTION_TEST_MAX_TOKENS = 512;

type ProviderFormProps = {
  profile?: ProviderProfile | null;
  onSaved: (profile: ProviderProfile) => void;
  onCancel: () => void;
  onDelete?: (profile: ProviderProfile) => void;
};

function parseOptionalNumber(value: string, label: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const number = Number(trimmed);
  if (!Number.isFinite(number)) throw new Error(`${label} must be a number`);
  return number;
}

function parseHeaders(value: string): Record<string, string> | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error("invalidHeaders");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("invalidHeaders");
  }
  for (const headerValue of Object.values(parsed)) {
    if (typeof headerValue !== "string") throw new Error("invalidHeaders");
  }
  return parsed as Record<string, string>;
}

export function ProviderForm({ profile, onSaved, onCancel, onDelete }: ProviderFormProps) {
  const { t } = useTranslation();
  const isEditing = Boolean(profile);
  const [name, setName] = useState(profile?.name ?? "");
  const [protocol, setProtocol] = useState<ProviderProtocol>(profile?.protocol ?? "openai");
  const [baseUrl, setBaseUrl] = useState(profile?.baseUrl ?? "");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(profile?.model ?? "");
  const [selectedModels, setSelectedModels] = useState(() =>
    profile ? getProfileModels(profile) : [],
  );
  const [customHeaders, setCustomHeaders] = useState(
    profile?.customHeaders ? JSON.stringify(profile.customHeaders, null, 2) : "",
  );
  const [temperature, setTemperature] = useState(
    profile?.temperature !== undefined ? String(profile.temperature) : "",
  );
  const [maxTokens, setMaxTokens] = useState(
    profile?.maxTokens !== undefined ? String(profile.maxTokens) : "",
  );
  const [keyStorage, setKeyStorage] = useState<KeyStorage>(profile?.keyStorage ?? "local");
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [models, setModels] = useState<ProviderModel[]>([]);
  const modelsRequest = useRef(0);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState("");
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!profile) {
      setHasExistingKey(false);
      return;
    }
    void getSecretForProfile(profile).then((secret) => {
      if (active) setHasExistingKey(Boolean(secret));
    });
    return () => {
      active = false;
    };
  }, [profile]);

  useEffect(() => {
    setModels([]);
    setModelsError("");
    setModelsLoading(false);
    return () => {
      modelsRequest.current += 1;
    };
  }, [protocol, baseUrl, apiKey, customHeaders]);

  const fetchedLabels = new Map(models.map(({ id, label }) => [id, label]));
  const savedLabels =
    protocol === profile?.protocol && baseUrl.trim().replace(/\/+$/, "") === profile.baseUrl
      ? profile.modelLabels
      : undefined;
  const labelFor = (id: string) => fetchedLabels.get(id) ?? getModelLabel(id, savedLabels);
  const availableModelIds = [...new Set([...fetchedLabels.keys(), ...selectedModels])].sort(
    (left, right) => left.localeCompare(right),
  );

  const title = isEditing ? t("settings.editProvider") : t("settings.addProvider");
  const keyPlaceholder = hasExistingKey ? t("settings.apiKeyKeep") : t("settings.apiKeyPlaceholder");

  const quickFill = (preset: (typeof PRESETS)[number]) => {
    setName(preset.name);
    setProtocol(preset.protocol);
    setBaseUrl(preset.baseUrl);
    if (!model) {
      setModel(preset.model);
      setSelectedModels([preset.model]);
    }
    setError("");
  };

  const toggleModel = (modelId: string) => {
    const inputModel = model.trim();
    const current =
      inputModel && !selectedModels.includes(inputModel)
        ? [...selectedModels, inputModel]
        : selectedModels;
    const selected = current.includes(modelId);
    const next = selected
      ? current.filter((item) => item !== modelId)
      : [...current, modelId];
    setSelectedModels(next);
    if (!selected && !model.trim()) setModel(modelId);
    if (selected && model.trim() === modelId) setModel(next[0] ?? "");
  };

  const addCustomModel = () => {
    const modelId = model.trim();
    if (!modelId) return;
    setSelectedModels((current) =>
      current.includes(modelId) ? current : [...current, modelId],
    );
  };

  const validate = () => {
    if (!name.trim()) throw new Error(t("settings.providerName"));
    if (!model.trim() && selectedModels.length === 0) throw new Error(t("settings.model"));
    validateApiUrl(baseUrl);
    const headers = parseHeaders(customHeaders);
    const temp = parseOptionalNumber(temperature, t("settings.temperature"));
    const tokens = parseOptionalNumber(maxTokens, t("settings.maxTokens"));
    if (temp !== undefined && (temp < 0 || temp > 2)) {
      throw new Error(`${t("settings.temperature")}: 0–2`);
    }
    if (tokens !== undefined && (!Number.isInteger(tokens) || tokens <= 0)) {
      throw new Error(`${t("settings.maxTokens")}: positive integer`);
    }
    return { headers, temp, tokens };
  };

  const buildProfile = (headers?: Record<string, string>, temp?: number, tokens?: number) => {
    const timestamp = Date.now();
    const defaultModel = model.trim() || selectedModels[0] || "";
    const modelIds = [...new Set([defaultModel, ...selectedModels].filter(Boolean))];
    const labels = modelIds.map((id) => [id, labelFor(id)] as const);
    const namedModels = labels.filter(([id, label]) => id !== label);
    return {
      id: profile?.id ?? createId(),
      name: name.trim(),
      protocol,
      baseUrl: baseUrl.trim().replace(/\/+$/, ""),
      model: defaultModel,
      models: modelIds,
      modelLabels: namedModels.length ? Object.fromEntries(namedModels) : undefined,
      customHeaders: headers,
      temperature: temp,
      maxTokens: tokens,
      keyStorage,
      createdAt: profile?.createdAt ?? timestamp,
      updatedAt: timestamp,
    } satisfies ProviderProfile;
  };

  const ensureApiAccess = async (onError: (message: string) => void) => {
    try {
      validateApiUrl(baseUrl);
    } catch {
      onError(t("settings.invalidUrl"));
      return false;
    }
    const granted = await requestHostPermission(baseUrl);
    if (!granted) {
      onError(t("settings.permissionDenied"));
      return false;
    }
    return true;
  };

  const ensurePermission = () => ensureApiAccess(setError);

  const handleLoadModels = async () => {
    const request = ++modelsRequest.current;
    setModelsError("");
    setModelsLoading(true);
    try {
      const granted = await ensureApiAccess((message) => {
        if (request === modelsRequest.current) setModelsError(message);
      });
      if (!granted || request !== modelsRequest.current) return;

      let headers: Record<string, string> | undefined;
      try {
        headers = parseHeaders(customHeaders);
      } catch {
        setModelsError(t("settings.invalidHeaders"));
        return;
      }

      setModels([]);
      const existingKey = profile ? await getSecretForProfile(profile) : null;
      if (request !== modelsRequest.current) return;
      const key = apiKey.trim() || existingKey || "";
      const next = await fetchProviderModels({
        protocol,
        baseUrl,
        apiKey: key,
        customHeaders: headers,
      });
      if (request !== modelsRequest.current) return;
      setModels(next);
      if (next.length === 0) setModelsError(t("settings.noModels"));
    } catch (cause) {
      if (request !== modelsRequest.current) return;
      const message = isTimeoutError(cause) ? t("errors.timeout") : providerErrorMessage(cause);
      setModelsError(t("settings.modelListFailed", { message }));
    } finally {
      if (request === modelsRequest.current) setModelsLoading(false);
    }
  };

  const handleSave = async () => {
    setError("");
    let parsed: ReturnType<typeof validate>;
    try {
      parsed = validate();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t("errors.requestFailed");
      setError(message === "invalidHeaders" ? t("settings.invalidHeaders") : message);
      return;
    }

    if (!(await ensurePermission())) return;

    setSaving(true);
    try {
      const next = buildProfile(parsed.headers, parsed.temp, parsed.tokens);
      const existingKey = profile ? await getSecretForProfile(profile) : null;
      const keyToSave = apiKey.trim() || existingKey || "";
      await upsertProfile(next);
      await saveSecret(next.id, keyToSave, keyStorage);
      toast.success(t("settings.providerSaved"));
      onSaved(next);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t("errors.requestFailed");
      setError(message === "invalidHeaders" ? t("settings.invalidHeaders") : message);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setError("");
    let parsed: ReturnType<typeof validate>;
    try {
      parsed = validate();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t("errors.requestFailed");
      setError(message === "invalidHeaders" ? t("settings.invalidHeaders") : message);
      return;
    }
    if (!(await ensurePermission())) return;
    setTesting(true);
    try {
      const next = buildProfile(parsed.headers, parsed.temp, parsed.tokens);
      const existingKey = profile ? await getSecretForProfile(profile) : null;
      const key = apiKey.trim() || existingKey || "";
      const result = await generateText({
        model: createLanguageModel(next, key),
        prompt: "Reply with exactly: OK",
        maxOutputTokens: CONNECTION_TEST_MAX_TOKENS,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(30_000),
      });
      if (!result.text.trim() && !result.finalStep.reasoningText?.trim()) {
        toast.warning(t("errors.noContent"));
      } else {
        toast.success(t("settings.testSuccess"));
      }
    } catch (cause) {
      const status = providerErrorStatus(cause);
      const message = cause instanceof Error ? cause.message : t("errors.requestFailed");
      toast.error(
        t("settings.testFailed", {
          message: status && !message.includes(String(status)) ? `${status}: ${message}` : message,
        }),
      );
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            {t("settings.modelsDescription")}
          </p>
        </div>
        {isEditing && onDelete && profile ? (
          <Button variant="ghost" size="sm" onClick={() => onDelete(profile)}>
            {t("delete")}
          </Button>
        ) : null}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400">{t("settings.quickFill")}</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 transition hover:border-buddy-300 hover:text-buddy-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-buddy-700 dark:hover:text-buddy-200"
            onClick={() => quickFill(preset)}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="provider-name">{t("settings.providerName")}</Label>
          <Input
            id="provider-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t("settings.providerNamePlaceholder")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="provider-protocol">{t("settings.protocol")}</Label>
          <SelectField
            id="provider-protocol"
            value={protocol}
            onChange={(event) => {
              const nextProtocol = event.target.value as ProviderProtocol;
              setProtocol(nextProtocol);
              if (!baseUrl) setBaseUrl(DEFAULT_BASE_URLS[nextProtocol]);
            }}
          >
            {Object.entries(PROTOCOL_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="provider-base-url">{t("settings.baseUrl")}</Label>
          <Input
            id="provider-base-url"
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.openai.com/v1"
            spellCheck={false}
          />
          <p className="text-[11px] leading-4 text-slate-400">{t("settings.baseUrlHint")}</p>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="provider-api-key">{t("settings.apiKey")}</Label>
          <Input
            id="provider-api-key"
            type="password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={keyPlaceholder}
            autoComplete="off"
            spellCheck={false}
          />
          <div className="flex items-start justify-between gap-3">
            <p className="text-[11px] leading-4 text-slate-400">{t("settings.apiKeySessionHint")}</p>
            <SelectField
              className="h-7 w-40 text-xs"
              value={keyStorage}
              onChange={(event) => setKeyStorage(event.target.value as KeyStorage)}
              aria-label={t("settings.keyStorage")}
            >
              <option value="local">{t("settings.keyStorageLocal")}</option>
              <option value="session">{t("settings.keyStorageSession")}</option>
            </SelectField>
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="provider-model">{t("settings.model")}</Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLoadModels}
              disabled={modelsLoading || saving || testing}
            >
              {modelsLoading ? <Spinner className="size-3.5" /> : <RefreshCw className="size-3.5" />}
              {modelsLoading ? t("settings.loadingModels") : t("settings.refreshModels")}
            </Button>
          </div>
          <Input
            id="provider-model"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            onBlur={addCustomModel}
            placeholder={t("settings.modelPlaceholder")}
            spellCheck={false}
          />
          <p className="text-[11px] leading-4 text-slate-400">{t("settings.modelHint")}</p>
          {availableModelIds.length > 0 ? (
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2 dark:border-slate-700 dark:bg-slate-950/40">
              {availableModelIds.map((id) => {
                const selected = selectedModels.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    title={id}
                    aria-pressed={selected}
                    onClick={() => toggleModel(id)}
                    className={cn(
                      "inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition",
                      selected
                        ? "border-buddy-500 bg-buddy-50 text-buddy-700 dark:border-buddy-600 dark:bg-buddy-950 dark:text-buddy-200"
                        : "border-slate-200 bg-white text-slate-600 hover:border-buddy-300 hover:text-buddy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-buddy-700 dark:hover:text-buddy-200",
                    )}
                  >
                    {selected ? <Check className="size-3 shrink-0" /> : null}
                    <span className="truncate">{labelFor(id)}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
          {selectedModels.length > 0 || models.length > 0 ? (
            <p className="text-[11px] leading-4 text-slate-400">
              {t("settings.modelsSelected", { count: selectedModels.length })}
              {models.length > 0
                ? ` · ${t("settings.modelsFetched", { count: models.length })}`
                : ""}
            </p>
          ) : null}
          {modelsError ? (
            <p className="text-[11px] leading-4 text-red-600 dark:text-red-400">{modelsError}</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="provider-temperature">{t("settings.temperature")}</Label>
          <Input
            id="provider-temperature"
            value={temperature}
            onChange={(event) => setTemperature(event.target.value)}
            placeholder="0.7"
            inputMode="decimal"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="provider-max-tokens">{t("settings.maxTokens")}</Label>
          <Input
            id="provider-max-tokens"
            value={maxTokens}
            onChange={(event) => setMaxTokens(event.target.value)}
            placeholder="4096"
            inputMode="numeric"
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="provider-headers">{t("settings.customHeaders")}</Label>
          <Textarea
            id="provider-headers"
            value={customHeaders}
            onChange={(event) => setCustomHeaders(event.target.value)}
            placeholder='{"HTTP-Referer": "https://example.com"}'
            className="min-h-16 font-mono text-xs"
            spellCheck={false}
          />
          <p className="text-[11px] leading-4 text-slate-400">{t("settings.customHeadersHint")}</p>
        </div>
      </div>

      {error ? <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p> : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleTest} disabled={testing || saving}>
            {testing ? <Spinner /> : <Sparkles className="size-4" />}
            {testing ? t("settings.testingConnection") : t("settings.testConnection")}
          </Button>
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            {t("cancel")}
          </Button>
        </div>
        <Button onClick={handleSave} disabled={saving || testing}>
          {saving ? t("saving") : t("settings.saveProvider")}
        </Button>
      </div>
    </section>
  );
}

