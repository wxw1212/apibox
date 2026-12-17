export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export interface KeyValue {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface FormDataField {
  id: string;
  key: string;
  value: string;
  fieldType: "text" | "file";
  enabled: boolean;
}

export type AuthConfig =
  | { type: "none" }
  | { type: "bearer"; token: string }
  | { type: "basic"; username: string; password: string }
  | { type: "apiKey"; key: string; value: string; addTo: "header" | "query" };

export type BodyConfig =
  | { type: "none" }
  | { type: "json"; content: string }
  | { type: "raw"; content: string; contentType: string }
  | { type: "formUrlEncoded"; fields: KeyValue[] }
  | { type: "multipart"; fields: FormDataField[] };

export interface ApiRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  params: KeyValue[];
  headers: KeyValue[];
  auth: AuthConfig;
  body: BodyConfig;
}

export interface CollectionFolder {
  id: string;
  name: string;
  requests: ApiRequest[];
}

export interface Environment {
  id: string;
  name: string;
  variables: KeyValue[];
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  request: ApiRequest;
  status?: number;
  durationMs?: number;
}

export interface HttpResponsePayload {
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  headers: KeyValue[];
  body: string;
  contentType: string;
}

export interface RequestTab {
  tabId: string;
  collectionId: string | null;
  savedRequestId: string | null;
  dirty: boolean;
  request: ApiRequest;
  loading: boolean;
  response: HttpResponsePayload | null;
  error: string | null;
}

export type SplitDirection = "vertical" | "horizontal";

export interface AppSettings {
  theme: "light" | "dark";
  splitDirection: SplitDirection;
  timeoutMs: number;
  ignoreSsl: boolean;
}

export interface WorkspaceData {
  collections: CollectionFolder[];
  environments: Environment[];
  activeEnvId: string | null;
  history: HistoryItem[];
  settings: AppSettings;
}

export interface ParsedCurl {
  method: string;
  url: string;
  headers: KeyValue[];
  auth: AuthConfig;
  body: BodyConfig;
  suggestedName: string;
}
