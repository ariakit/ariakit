// One example answer for each address of the server, and for each error. They
// are the answers for the versions in `fixtures/versions`, so the tests of the
// real server can save these versions and compare its answers with these.
import docsJson from "../fixtures/versions/2026-12-15/docs.json" with { type: "json" };
import filesJson from "../fixtures/versions/2026-12-15/files.json" with { type: "json" };
import guidesJson from "../fixtures/versions/2026-12-15/guides.json" with { type: "json" };
import manifestJson from "../fixtures/versions/2026-12-15/manifest.json" with { type: "json" };
import type {
  DeviceCodeAnswer,
  DeviceTokenAnswer,
  DeviceTokenError,
  DocsAnswer,
  ErrorAnswer,
  FileId,
  FilesAnswer,
  GuideAnswer,
  ListAnswer,
  NamesAnswer,
  ServerCode,
  SessionAnswer,
} from "./protocol.ts";
import { CLIENT_ID, manifestSchema, versionFilesSchema } from "./protocol.ts";

export interface ApiExample<T> {
  request: {
    method: "GET" | "POST" | "DELETE";
    path: string;
    /** Sent as JSON. */
    body?: Record<string, string>;
    /** False for a request without the header `Authorization`. */
    signedIn: boolean;
  };
  status: number;
  answer: T;
}

// The parse also turns the strings of the JSON into the types of the contract.
const manifest = manifestSchema.parse(manifestJson);
const files = versionFilesSchema.parse(filesJson);

/** The entries that an answer has, written by hand and not by the server. */
function pick<K extends string, V>(record: Record<K, V>, keys: K[]) {
  const entries = keys.map((key) => [key, record[key]] as const);
  // `Object.fromEntries` returns the keys as strings.
  return Object.fromEntries(entries) as Record<K, V>;
}

const { version, commit, groups, models, requires } = manifest;

/** The parts of a manifest that each answer has. */
const base = {
  format: manifest.format,
  version,
  commit,
  groups,
  models,
  requires,
  gone: [],
};

const deviceCode: ApiExample<DeviceCodeAnswer> = {
  request: {
    method: "POST",
    path: "/api/auth/device/code",
    body: { client_id: CLIENT_ID },
    signedIn: false,
  },
  status: 200,
  answer: {
    device_code: "device-code-1",
    user_code: "BCDFGHJK",
    verification_uri: "https://next.ariakit.com/device",
    verification_uri_complete:
      "https://next.ariakit.com/device?user_code=BCDFGHJK",
    expires_in: 1800,
    interval: 5,
  },
};

const deviceTokenRequest = {
  method: "POST",
  path: "/api/auth/device/token",
  body: {
    grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    device_code: "device-code-1",
    client_id: CLIENT_ID,
  },
  signedIn: false,
} as const;

const deviceToken: ApiExample<DeviceTokenAnswer> = {
  request: deviceTokenRequest,
  status: 200,
  answer: {
    access_token: "token-1",
    token_type: "Bearer",
    expires_in: 2592000,
  },
};

const deviceTokenWaiting: ApiExample<DeviceTokenError> = {
  request: deviceTokenRequest,
  status: 400,
  answer: { error: "authorization_pending" },
};

const list: ApiExample<ListAnswer> = {
  request: {
    method: "GET",
    path: "/api/cli/v1/list?group=dialog",
    signedIn: true,
  },
  status: 200,
  answer: {
    version: "2026-12-15",
    latest: "2026-12-15",
    groups: {
      "code-block": { title: "Code block" },
      dialog: { title: "Dialog" },
      frame: { title: "Frame" },
      input: { title: "Input" },
      navigation: { title: "Navigation" },
      tabs: { title: "Tabs" },
      ui: { title: "UI components" },
    },
    items: [
      {
        name: "dialog",
        type: "example",
        title: "Dialog",
        group: "dialog",
        use: "Use it to ask a person before you delete something.",
      },
      {
        name: "dialog/side-sheet",
        type: "example",
        title: "Side sheet",
        group: "dialog",
        use: "Use it for filters or settings next to the page.",
      },
      {
        name: "dialog/wizard",
        type: "example",
        title: "Wizard",
        group: "dialog",
        plus: true,
        use: "Use it for a long form with several steps.",
      },
    ],
  },
};

const docs: ApiExample<DocsAnswer> = {
  request: {
    method: "GET",
    path: "/api/cli/v1/docs?name=dialog",
    signedIn: true,
  },
  status: 200,
  answer: {
    version: "2026-12-15",
    latest: "2026-12-15",
    name: "dialog",
    docs: docsJson.dialog,
    source: pick(files, ["examples/dialog.tsx"]),
    manifest: {
      ...base,
      items: pick(manifest.items, ["dialog"]),
      files: pick(manifest.files, [
        "components/button.tsx",
        "components/dialog.tsx",
        "examples/dialog.tsx",
      ]),
      packages: { "@ariakit/react": "^0.4.45", clava: "^0.7.5" },
    },
    components: ["ui/button", "ui/dialog"],
  },
};

const topBarFiles: FileId[] = [
  "components/separator.tsx",
  "examples/navigation/router.tsx",
  "examples/navigation/top-bar.tsx",
];

const filesAnswer: ApiExample<FilesAnswer> = {
  request: {
    method: "GET",
    path: "/api/cli/v1/files?names=navigation/top-bar",
    signedIn: true,
  },
  status: 200,
  answer: {
    version: "2026-12-15",
    latest: "2026-12-15",
    manifest: {
      ...base,
      items: pick(manifest.items, ["navigation/top-bar"]),
      files: pick(manifest.files, topBarFiles),
      packages: manifest.packages,
    },
    files: pick(files, [
      "examples/navigation/router.tsx",
      "examples/navigation/top-bar.tsx",
    ]),
  },
};

/** Only for an account with Ariakit Plus, so it is not in `apiExamples`. */
export const guideExample: ApiExample<GuideAnswer> = {
  request: {
    method: "GET",
    path: "/api/cli/v1/guide?topic=design",
    signedIn: true,
  },
  status: 200,
  answer: {
    version: "2026-12-15",
    latest: "2026-12-15",
    topic: "design",
    text: guidesJson.design,
  },
};

const session: ApiExample<SessionAnswer> = {
  request: { method: "GET", path: "/api/cli/v1/session", signedIn: true },
  status: 200,
  answer: { email: "ada@example.com", plus: false },
};

const endSession: ApiExample<null> = {
  request: { method: "DELETE", path: "/api/cli/v1/session", signedIn: true },
  status: 204,
  answer: null,
};

const names: ApiExample<NamesAnswer> = {
  request: { method: "GET", path: "/api/cli/v1/names", signedIn: false },
  status: 200,
  answer: {
    version: "2026-12-15",
    commit: "8a4b6c0d1e2f3a5b7c9d0e1f2a3b4c5d6e7f8091",
    names: {
      "code-block": "add",
      dialog: "add",
      "dialog/side-sheet": "add",
      "dialog/wizard": "add",
      "frame/greeting": "add",
      "frame/welcome": "add",
      "input/labeled": "add",
      navigation: "add",
      "navigation/steps": "add",
      "navigation/top-bar": "add",
      "tabs/nextjs": "read",
      "ui/button": "add",
      "ui/button-group": "add",
      "ui/card": "add",
      "ui/card-title": "add",
      "ui/dialog": "add",
      "ui/frame": "add",
      "ui/input": "add",
      "ui/message": "add",
      "ui/select": "add",
      "ui/separator": "add",
      "ui/tip": "add",
    },
  },
};

/** The answers when everything works, and a sign-in that waits. */
export const apiExamples = {
  deviceCode,
  deviceTokenWaiting,
  deviceToken,
  list,
  docs,
  files: filesAnswer,
  session,
  endSession,
  names,
};

/**
 * One request and answer for each error. The request alone does not lead to
 * `UPGRADE`, `LIMIT`, and `SERVER`. The server never sends the first one yet,
 * but each program must know it before.
 */
export const errorExamples: {
  [Code in ServerCode]: ApiExample<ErrorAnswer & { code: Code }>;
} = {
  UPGRADE: {
    request: {
      method: "GET",
      path: "/api/cli/v1/files?names=ui/*",
      signedIn: true,
    },
    status: 426,
    answer: {
      code: "UPGRADE",
      message: "This version of ariakit is too old.",
      command: "npx ariakit@latest",
    },
  },
  SIGN_IN: {
    request: { ...session.request, signedIn: false },
    status: 401,
    answer: { code: "SIGN_IN", message: "Sign in to your Ariakit account." },
  },
  LIMIT: {
    request: session.request,
    status: 429,
    answer: {
      code: "LIMIT",
      message: "Your account can make 60 requests in a minute.",
    },
  },
  REQUEST: {
    request: {
      method: "GET",
      path: "/api/cli/v1/files?names=tabs/nextjs",
      signedIn: true,
    },
    status: 400,
    answer: {
      code: "REQUEST",
      message:
        "tabs/nextjs: This example is a folder of pages, so read it and write your own.",
    },
  },
  VERSION: {
    request: {
      method: "GET",
      path: "/api/cli/v1/list?version=2020-01-01",
      signedIn: true,
    },
    status: 404,
    answer: {
      code: "VERSION",
      message: "The version 2020-01-01 does not exist.",
    },
  },
  NAME: {
    request: {
      method: "GET",
      path: "/api/cli/v1/docs?name=dialogs",
      signedIn: true,
    },
    status: 404,
    answer: {
      code: "NAME",
      message: "Unknown name: dialogs",
      names: ["dialogs"],
      similar: ["dialog", "ui/dialog"],
    },
  },
  PLUS: {
    request: {
      method: "GET",
      path: "/api/cli/v1/files?names=dialog/wizard",
      signedIn: true,
    },
    status: 403,
    answer: {
      code: "PLUS",
      message: "dialog/wizard needs Ariakit Plus.",
      url: "/plus",
      command: "npx ariakit@latest add ui/button ui/dialog",
    },
  },
  SERVER: {
    request: session.request,
    status: 500,
    answer: {
      code: "SERVER",
      message: "Something went wrong on our side.",
    },
  },
};

/** `PLUS` for an example without a component, so there is nothing to add. */
export const plusWithoutComponents: ApiExample<ErrorAnswer & { code: "PLUS" }> =
  {
    request: {
      method: "GET",
      path: "/api/cli/v1/files?names=navigation/steps",
      signedIn: true,
    },
    status: 403,
    answer: {
      code: "PLUS",
      message: "navigation/steps needs Ariakit Plus.",
      url: "/plus",
      command: "npx ariakit@latest list",
    },
  };
