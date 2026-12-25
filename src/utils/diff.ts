export interface DiffLine {
  type: 'equal' | 'add' | 'remove';
  lineNumberOld: number | null;
  lineNumberNew: number | null;
  content: string;
}

/**
 * Computes a clean line-by-line diff between two firmware versions using LCS
 * with a fallback guard for very large files.
 */
export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const a = oldText.split('\n');
  const b = newText.split('\n');

  // Guard for very large inputs
  if (a.length * b.length > 900_000) {
    const result: DiffLine[] = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) {
        result.push({ type: 'equal', lineNumberOld: i + 1, lineNumberNew: i + 1, content: a[i] ?? '' });
      } else {
        if (i < a.length) {
          result.push({ type: 'remove', lineNumberOld: i + 1, lineNumberNew: null, content: a[i] });
        }
        if (i < b.length) {
          result.push({ type: 'add', lineNumberOld: null, lineNumberNew: i + 1, content: b[i] });
        }
      }
    }
    return result;
  }

  const m = a.length;
  const n = b.length;
  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'equal', lineNumberOld: i + 1, lineNumberNew: j + 1, content: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'remove', lineNumberOld: i + 1, lineNumberNew: null, content: a[i] });
      i++;
    } else {
      result.push({ type: 'add', lineNumberOld: null, lineNumberNew: j + 1, content: b[j] });
      j++;
    }
  }

  while (i < m) {
    result.push({ type: 'remove', lineNumberOld: i + 1, lineNumberNew: null, content: a[i] });
    i++;
  }
  while (j < n) {
    result.push({ type: 'add', lineNumberOld: null, lineNumberNew: j + 1, content: b[j] });
    j++;
  }

  return result;
}
