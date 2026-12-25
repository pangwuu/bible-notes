const handler = require('../../api/esv');

const originalFetch = global.fetch;

function call(req: any) {
  const res: any = {
    headers: {},
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: any) {
      this.body = body;
      return this;
    },
  };
  return handler({ method: 'GET', headers: {}, query: {}, ...req }, res).then(() => res);
}

describe('ESV proxy', () => {
  const upstream = jest.fn();

  beforeEach(() => {
    process.env.ESV_API_TOKEN = 'server-token';
    global.fetch = upstream as any;
    upstream.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    delete process.env.ESV_API_TOKEN;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('adds the token to the ESV request and returns only the passages', async () => {
    upstream.mockResolvedValue({
      ok: true,
      json: async () => ({ query: 'John 3:16', passages: ['[16] For God so loved'] }),
    });

    const res = await call({ query: { q: 'John 3:16' } });

    const [url, init] = upstream.mock.calls[0];
    expect(new URL(url).origin).toBe('https://api.esv.org');
    expect(new URL(url).searchParams.get('q')).toBe('John 3:16');
    expect(init.headers.Authorization).toBe('Token server-token');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ passages: ['[16] For God so loved'] });
  });

  test('a query cannot add its own upstream parameters', async () => {
    upstream.mockResolvedValue({ ok: true, json: async () => ({ passages: [] }) });

    await call({ query: { q: 'John 3&include-footnotes=true' } });

    const params = new URL(upstream.mock.calls[0][0]).searchParams;
    expect(params.getAll('include-footnotes')).toEqual(['false']);
  });

  test.each([undefined, '', ' ', ['John 3', 'John 4'], 'x'.repeat(201)])(
    'rejects an invalid query without calling ESV',
    async (q) => {
      const res = await call({ query: { q } });
      expect(res.statusCode).toBe(400);
      expect(upstream).not.toHaveBeenCalled();
    }
  );

  test('rejects other methods', async () => {
    expect((await call({ method: 'POST', query: { q: 'John 3' } })).statusCode).toBe(405);
  });

  test('reports a missing token, rate limits and upstream failures', async () => {
    upstream.mockResolvedValueOnce({ ok: false, status: 429 });
    expect((await call({ query: { q: 'John 3' } })).statusCode).toBe(429);

    upstream.mockResolvedValueOnce({ ok: false, status: 401 });
    expect((await call({ query: { q: 'John 3' } })).statusCode).toBe(502);

    upstream.mockRejectedValueOnce(new Error('offline'));
    expect((await call({ query: { q: 'John 3' } })).statusCode).toBe(502);

    delete process.env.ESV_API_TOKEN;
    expect((await call({ query: { q: 'John 3' } })).statusCode).toBe(503);
  });

  test('allows cross-origin reads from the local dev server only', async () => {
    const allowed = async (origin: string) =>
      (await call({ headers: { origin } })).headers['Access-Control-Allow-Origin'];

    expect(await allowed('http://localhost:8081')).toBe('http://localhost:8081');
    expect(await allowed('https://example.com')).toBeUndefined();
    expect(await allowed('http://localhost.example.com')).toBeUndefined();
  });
});
