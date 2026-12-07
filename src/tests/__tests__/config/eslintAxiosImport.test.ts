/**
 * @jest-environment node
 */
import { execFileSync } from 'node:child_process';

/**
 * Fixture test for the axios / readApiKey `no-restricted-imports` rules in eslint.config.js
 * (CLAUDE.md → Storage and security): only `src/services/**` may import axios (through
 * `httpClient`); `readApiKey` stays restricted everywhere except the Anthropic service and tests.
 * Same approach as eslintTextScaling.test.ts: one child Node process lints all fixtures with the
 * project's real config.
 */
interface Fixture {
  file: string;
  code: string;
}

const FIXTURES: Record<string, Fixture> = {
  uiAxios: { file: 'src/ui/components/Fixture/Fixture.tsx', code: "import axios from 'axios';\nexport const x = axios;\n" },
  uiAxiosNamed: { file: 'src/ui/screens/Fixture/useFixture.ts', code: "import { create } from 'axios';\nexport const x = create;\n" },
  uiAxiosSubpath: { file: 'src/ui/widgets/Fixture/Fixture.tsx', code: "import adapter from 'axios/lib/adapters/xhr';\nexport const x = adapter;\n" },
  hooksAxios: { file: 'src/hooks/useFixture.ts', code: "import axios from 'axios';\nexport const x = axios;\n" },
  servicesAxios: { file: 'src/services/http/fixture.ts', code: "import axios from 'axios';\nexport const x = axios;\n" },
  zenQuotesAxios: { file: 'src/services/zenquotes/fixture.ts', code: "import { isAxiosError } from 'axios';\nexport const x = isAxiosError;\n" },
  testsAxios: { file: 'src/tests/__tests__/fixture.test.ts', code: "import axios from 'axios';\nexport const x = axios;\n" },
  servicesReadApiKey: {
    file: 'src/services/http/fixture.ts',
    code: "import { readApiKey } from '@/services/storage/secureKeyStore';\nexport const x = readApiKey;\n",
  },
  anthropicReadApiKey: {
    file: 'src/services/anthropic/fixture.ts',
    code: "import { readApiKey } from '@/services/storage/secureKeyStore';\nexport const x = readApiKey;\n",
  },
  uiReadApiKey: {
    file: 'src/ui/components/Fixture/Fixture.tsx',
    code: "import { readApiKey } from '@/services/storage/secureKeyStore';\nexport const x = readApiKey;\n",
  },
  servicesNavigation: {
    file: 'src/services/http/fixture.ts',
    code: "import { Tabs } from 'expo-router';\nexport const x = Tabs;\n",
  },
};

const SCRIPT = `
  const { ESLint } = require('eslint');
  const path = require('path');
  const fixtures = JSON.parse(process.argv[1]);
  (async () => {
    const eslint = new ESLint({ cwd: process.cwd(), overrideConfigFile: path.join(process.cwd(), 'eslint.config.js') });
    const out = {};
    for (const [name, { file, code }] of Object.entries(fixtures)) {
      const [result] = await eslint.lintText(code, { filePath: path.join(process.cwd(), file) });
      out[name] = result.messages.filter((m) => m.ruleId === 'no-restricted-imports').map((m) => m.message);
    }
    process.stdout.write(JSON.stringify(out));
  })();
`;

let found: Record<string, string[]>;

beforeAll(() => {
  const stdout = execFileSync(process.execPath, ['-e', SCRIPT, JSON.stringify(FIXTURES)], {
    env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '' },
    encoding: 'utf8',
  });
  found = JSON.parse(stdout) as Record<string, string[]>;
}, 120000);

const AXIOS_MESSAGE = 'Only src/services/** may import axios';

describe('axios import restriction', () => {
  it.each(['uiAxios', 'uiAxiosNamed', 'uiAxiosSubpath', 'hooksAxios'])('flags axios outside services (%s)', (name) => {
    expect(found[name].some((m) => m.includes(AXIOS_MESSAGE))).toBe(true);
  });

  it.each(['servicesAxios', 'zenQuotesAxios', 'testsAxios'])('allows axios under services and tests (%s)', (name) => {
    expect(found[name]).toEqual([]);
  });
});

describe('readApiKey restriction', () => {
  it('still flags readApiKey in src/services outside anthropic', () => {
    expect(found.servicesReadApiKey.some((m) => m.includes('Only the Anthropic service'))).toBe(true);
  });

  it('allows readApiKey in the Anthropic service', () => {
    expect(found.anthropicReadApiKey).toEqual([]);
  });

  it('flags readApiKey in the UI', () => {
    expect(found.uiReadApiKey.some((m) => m.includes('Only the Anthropic service'))).toBe(true);
  });

  it('keeps the navigation restrictions under src/services', () => {
    expect(found.servicesNavigation.length).toBeGreaterThan(0);
  });
});
