## How to read these metrics

The layers measure different things — **don't mix them up**:

| Metric | Scope | Used for |
|---|---|---|
| QPS | gateway | capacity planning |
| P99 | end-to-end | experience sign-off |

> The sampling window is 5 minutes, shorter than one release observation period.

1. First check whether P99 regressed
2. Then check whether QPS is being throttled

Queue length depends only on arrival rate and residence time:

$$
Q = \lambda W
$$

```bash
hey -z 30s -c 50 https://example.com/api
```

---

The *sampling window* is shorter than one release observation period, so these numbers only hold for the current version.

Load-test script in the [example repo](https://example.com/bench "load-test script").
