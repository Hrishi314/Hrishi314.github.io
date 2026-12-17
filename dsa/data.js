/*
 * DSA practice data, built from the LeetCode profile review (Dec 2026).
 * Each problem: [slug, title, difficulty, tier, note]
 *   tier 1 = essential (10-day plan), 2 = core (20-day), 3 = extended (30-day), 4 = advanced (45-day)
 *   note: 'attempt' = you attempted it before and did not get it accepted
 *         'resolve' = already solved once; re-solve from memory under a timer
 * Links are built as https://leetcode.com/problems/<slug>/
 */
(function () {
  const topics = [
    {
      id: 'sliding-window',
      name: 'Sliding Window',
      why: 'Your worst solve rate: 9 solved against 7 attempted and not accepted.',
      template: 'Grow right; while the window is invalid, shrink left; record the answer. For "exactly K", use atMost(K) - atMost(K-1).',
      problems: [
        ['maximum-average-subarray-i', 'Maximum Average Subarray I', 'Easy', 4, 'resolve'],
        ['maximum-number-of-vowels-in-a-substring-of-given-length', 'Maximum Number of Vowels in a Substring of Given Length', 'Medium', 1, 'attempt'],
        ['longest-substring-without-repeating-characters', 'Longest Substring Without Repeating Characters', 'Medium', 1, 'resolve'],
        ['longest-repeating-character-replacement', 'Longest Repeating Character Replacement', 'Medium', 2, 'resolve'],
        ['permutation-in-string', 'Permutation in String', 'Medium', 1],
        ['max-consecutive-ones-iii', 'Max Consecutive Ones III', 'Medium', 3, 'resolve'],
        ['binary-subarrays-with-sum', 'Binary Subarrays With Sum', 'Medium', 2, 'attempt'],
        ['fruit-into-baskets', 'Fruit Into Baskets', 'Medium', 2],
        ['minimum-swaps-to-group-all-1s-together-ii', "Minimum Swaps to Group All 1's Together II", 'Medium', 3, 'attempt'],
        ['subarrays-with-k-different-integers', 'Subarrays with K Different Integers', 'Hard', 3, 'attempt'],
        ['count-number-of-nice-subarrays', 'Count Number of Nice Subarrays', 'Medium', 4],
        ['minimum-window-substring', 'Minimum Window Substring', 'Hard', 1],
      ],
    },
    {
      id: 'prefix-sum',
      name: 'Prefix Sum + Hashing',
      why: 'Subarray-count questions are OA favourites; only 10 Medium/Hard solved here.',
      template: 'seen = {0: 1}; for each prefix p: count += seen[p - k]; seen[p] += 1.',
      problems: [
        ['range-sum-query-immutable', 'Range Sum Query - Immutable', 'Easy', 2],
        ['product-of-array-except-self', 'Product of Array Except Self', 'Medium', 3, 'resolve'],
        ['subarray-sum-equals-k', 'Subarray Sum Equals K', 'Medium', 1],
        ['contiguous-array', 'Contiguous Array', 'Medium', 1],
        ['continuous-subarray-sum', 'Continuous Subarray Sum', 'Medium', 2],
        ['subarray-sums-divisible-by-k', 'Subarray Sums Divisible by K', 'Medium', 3],
        ['range-sum-query-2d-immutable', 'Range Sum Query 2D - Immutable', 'Medium', 4],
        ['product-of-the-last-k-numbers', 'Product of the Last K Numbers', 'Medium', 4, 'attempt'],
      ],
    },
    {
      id: 'monotonic-stack',
      name: 'Monotonic Stack & Queue',
      why: 'Only 2 solved; Daily Temperatures and Min Stack are unsolved attempts.',
      template: 'Keep the stack sorted; pop while the new element breaks the order. Each pop is the moment that element\'s answer is known.',
      problems: [
        ['next-greater-element-i', 'Next Greater Element I', 'Easy', 4, 'resolve'],
        ['final-prices-with-a-special-discount-in-a-shop', 'Final Prices With a Special Discount in a Shop', 'Easy', 3, 'attempt'],
        ['daily-temperatures', 'Daily Temperatures', 'Medium', 1, 'attempt'],
        ['min-stack', 'Min Stack', 'Medium', 1, 'attempt'],
        ['next-greater-element-ii', 'Next Greater Element II', 'Medium', 2],
        ['online-stock-span', 'Online Stock Span', 'Medium', 3],
        ['remove-k-digits', 'Remove K Digits', 'Medium', 4],
        ['sum-of-subarray-minimums', 'Sum of Subarray Minimums', 'Medium', 4],
        ['largest-rectangle-in-histogram', 'Largest Rectangle in Histogram', 'Hard', 1],
        ['trapping-rain-water', 'Trapping Rain Water', 'Hard', 2],
        ['sliding-window-maximum', 'Sliding Window Maximum', 'Hard', 2],
        ['maximal-rectangle', 'Maximal Rectangle', 'Hard', 4],
      ],
    },
    {
      id: 'binary-search',
      name: 'Binary Search (incl. on the Answer)',
      why: 'Two unsolved attempts are "binary search the answer" problems.',
      template: 'lo, hi = smallest, largest possible answer; while lo < hi: mid = (lo + hi) // 2; if feasible(mid): hi = mid else lo = mid + 1.',
      problems: [
        ['search-in-rotated-sorted-array', 'Search in Rotated Sorted Array', 'Medium', 3, 'resolve'],
        ['koko-eating-bananas', 'Koko Eating Bananas', 'Medium', 1],
        ['find-minimum-in-rotated-sorted-array', 'Find Minimum in Rotated Sorted Array', 'Medium', 4, 'resolve'],
        ['capacity-to-ship-packages-within-d-days', 'Capacity To Ship Packages Within D Days', 'Medium', 3, 'resolve'],
        ['minimum-speed-to-arrive-on-time', 'Minimum Speed to Arrive on Time', 'Medium', 1, 'attempt'],
        ['search-a-2d-matrix-ii', 'Search a 2D Matrix II', 'Medium', 2, 'attempt'],
        ['split-array-largest-sum', 'Split Array Largest Sum', 'Hard', 3],
        ['minimize-the-maximum-difference-of-pairs', 'Minimize the Maximum Difference of Pairs', 'Medium', 4, 'attempt'],
        ['median-of-two-sorted-arrays', 'Median of Two Sorted Arrays', 'Hard', 4, 'resolve'],
      ],
    },
    {
      id: 'trees',
      name: 'Trees & BSTs',
      why: '11 Binary Tree problems solved, only 3 of them Medium or Hard.',
      template: 'Post-order DFS: decide what each call returns to its parent, and what global answer it updates on the side.',
      problems: [
        ['maximum-depth-of-binary-tree', 'Maximum Depth of Binary Tree', 'Easy', 4, 'resolve'],
        ['invert-binary-tree', 'Invert Binary Tree', 'Easy', 4, 'resolve'],
        ['diameter-of-binary-tree', 'Diameter of Binary Tree', 'Easy', 1],
        ['balanced-binary-tree', 'Balanced Binary Tree', 'Easy', 2],
        ['subtree-of-another-tree', 'Subtree of Another Tree', 'Easy', 4, 'resolve'],
        ['binary-tree-level-order-traversal', 'Binary Tree Level Order Traversal', 'Medium', 2, 'resolve'],
        ['binary-tree-right-side-view', 'Binary Tree Right Side View', 'Medium', 2],
        ['validate-binary-search-tree', 'Validate Binary Search Tree', 'Medium', 1],
        ['kth-smallest-element-in-a-bst', 'Kth Smallest Element in a BST', 'Medium', 3, 'resolve'],
        ['lowest-common-ancestor-of-a-binary-search-tree', 'Lowest Common Ancestor of a Binary Search Tree', 'Medium', 2],
        ['lowest-common-ancestor-of-a-binary-tree', 'Lowest Common Ancestor of a Binary Tree', 'Medium', 1],
        ['construct-binary-tree-from-preorder-and-inorder-traversal', 'Construct Binary Tree from Preorder and Inorder Traversal', 'Medium', 3],
        ['path-sum-iii', 'Path Sum III', 'Medium', 3],
        ['count-good-nodes-in-binary-tree', 'Count Good Nodes in Binary Tree', 'Medium', 4],
        ['binary-tree-zigzag-level-order-traversal', 'Binary Tree Zigzag Level Order Traversal', 'Medium', 4],
        ['all-nodes-distance-k-in-binary-tree', 'All Nodes Distance K in Binary Tree', 'Medium', 4],
        ['binary-tree-maximum-path-sum', 'Binary Tree Maximum Path Sum', 'Hard', 2, 'resolve'],
        ['serialize-and-deserialize-binary-tree', 'Serialize and Deserialize Binary Tree', 'Hard', 3],
      ],
    },
    {
      id: 'graphs-1',
      name: 'Graphs I: BFS, DFS, Union-Find',
      why: 'Biggest gap: 9 Graph problems solved; Number of Islands not yet solved.',
      template: 'Grid BFS level by level (mark visited on push). DSU with path compression + union by size for dynamic connectivity.',
      problems: [
        ['flood-fill', 'Flood Fill', 'Easy', 3],
        ['find-if-path-exists-in-graph', 'Find if Path Exists in Graph', 'Easy', 4],
        ['number-of-islands', 'Number of Islands', 'Medium', 1],
        ['rotting-oranges', 'Rotting Oranges', 'Medium', 1],
        ['max-area-of-island', 'Max Area of Island', 'Medium', 2],
        ['number-of-provinces', 'Number of Provinces', 'Medium', 2],
        ['redundant-connection', 'Redundant Connection', 'Medium', 2],
        ['clone-graph', 'Clone Graph', 'Medium', 3, 'resolve'],
        ['01-matrix', '01 Matrix', 'Medium', 3],
        ['pacific-atlantic-water-flow', 'Pacific Atlantic Water Flow', 'Medium', 3, 'resolve'],
        ['surrounded-regions', 'Surrounded Regions', 'Medium', 4],
        ['number-of-operations-to-make-network-connected', 'Number of Operations to Make Network Connected', 'Medium', 4],
        ['accounts-merge', 'Accounts Merge', 'Medium', 4],
      ],
    },
    {
      id: 'graphs-2',
      name: 'Graphs II: Topological Sort & Shortest Paths',
      why: '1 topological sort and 2 shortest-path problems solved.',
      template: "Kahn's algorithm (in-degree queue; fewer than n nodes output = cycle). Dijkstra with a min-heap of (dist, node); skip stale entries.",
      problems: [
        ['course-schedule', 'Course Schedule', 'Medium', 1],
        ['network-delay-time', 'Network Delay Time', 'Medium', 1],
        ['course-schedule-ii', 'Course Schedule II', 'Medium', 2],
        ['shortest-path-in-binary-matrix', 'Shortest Path in Binary Matrix', 'Medium', 2],
        ['cheapest-flights-within-k-stops', 'Cheapest Flights Within K Stops', 'Medium', 3],
        ['path-with-minimum-effort', 'Path With Minimum Effort', 'Medium', 3],
        ['min-cost-to-connect-all-points', 'Min Cost to Connect All Points', 'Medium', 3],
        ['find-eventual-safe-states', 'Find Eventual Safe States', 'Medium', 4],
        ['minimum-height-trees', 'Minimum Height Trees', 'Medium', 4],
        ['word-ladder', 'Word Ladder', 'Hard', 2],
        ['swim-in-rising-water', 'Swim in Rising Water', 'Hard', 4],
      ],
    },
    {
      id: 'heap-intervals',
      name: 'Heaps & Intervals',
      why: 'Top-K, scheduling and interval sweeps are short, frequent OA problems.',
      template: 'Top-K = min-heap of size K. Running median = two heaps. Intervals: sort by start, then merge or sweep with a heap of end times.',
      problems: [
        ['last-stone-weight', 'Last Stone Weight', 'Easy', 4, 'resolve'],
        ['k-closest-points-to-origin', 'K Closest Points to Origin', 'Medium', 3, 'resolve'],
        ['task-scheduler', 'Task Scheduler', 'Medium', 1],
        ['insert-interval', 'Insert Interval', 'Medium', 3, 'resolve'],
        ['divide-intervals-into-minimum-number-of-groups', 'Divide Intervals Into Minimum Number of Groups (Meeting Rooms II)', 'Medium', 1],
        ['top-k-frequent-elements', 'Top K Frequent Elements', 'Medium', 2, 'resolve'],
        ['merge-intervals', 'Merge Intervals', 'Medium', 2, 'resolve'],
        ['non-overlapping-intervals', 'Non-overlapping Intervals', 'Medium', 1],
        ['kth-largest-element-in-an-array', 'Kth Largest Element in an Array', 'Medium', 3, 'resolve'],
        ['remove-stones-to-minimize-the-total', 'Remove Stones to Minimize the Total', 'Medium', 4, 'attempt'],
        ['design-twitter', 'Design Twitter', 'Medium', 4],
        ['find-median-from-data-stream', 'Find Median from Data Stream', 'Hard', 2, 'resolve'],
        ['merge-k-sorted-lists', 'Merge k Sorted Lists', 'Hard', 4, 'resolve'],
      ],
    },
    {
      id: 'backtracking',
      name: 'Backtracking',
      why: 'Only 2 solved; N-Queens is an unsolved attempt.',
      template: 'Choose, recurse, un-choose. Sort + skip nums[i] == nums[i-1] when i > start to drop duplicates; recurse on i (reuse) or i+1 (no reuse).',
      problems: [
        ['subsets', 'Subsets', 'Medium', 1],
        ['permutations', 'Permutations', 'Medium', 1],
        ['word-search', 'Word Search', 'Medium', 1],
        ['subsets-ii', 'Subsets II', 'Medium', 2],
        ['combination-sum', 'Combination Sum', 'Medium', 2, 'resolve'],
        ['combination-sum-ii', 'Combination Sum II', 'Medium', 2],
        ['generate-parentheses', 'Generate Parentheses', 'Medium', 2],
        ['permutations-ii', 'Permutations II', 'Medium', 3],
        ['letter-combinations-of-a-phone-number', 'Letter Combinations of a Phone Number', 'Medium', 3],
        ['palindrome-partitioning', 'Palindrome Partitioning', 'Medium', 3],
        ['n-queens', 'N-Queens', 'Hard', 3, 'attempt'],
        ['sudoku-solver', 'Sudoku Solver', 'Hard', 4],
        ['word-search-ii', 'Word Search II', 'Hard', 4],
      ],
    },
    {
      id: 'trie-design',
      name: 'Trie & Design',
      why: '2 Trie and 6 Design problems solved; LRU Cache not yet solved.',
      template: 'Trie node = dict of children + end flag. LRU = hash map + doubly linked list (or OrderedDict with move_to_end).',
      problems: [
        ['implement-trie-prefix-tree', 'Implement Trie (Prefix Tree)', 'Medium', 1],
        ['lru-cache', 'LRU Cache', 'Medium', 1],
        ['design-add-and-search-words-data-structure', 'Design Add and Search Words Data Structure', 'Medium', 2],
        ['insert-delete-getrandom-o1', 'Insert Delete GetRandom O(1)', 'Medium', 2],
        ['time-based-key-value-store', 'Time Based Key-Value Store', 'Medium', 3],
        ['lfu-cache', 'LFU Cache', 'Hard', 4],
      ],
    },
    {
      id: 'dp-1',
      name: 'DP I: Grid & Knapsack',
      why: '7 DP attempts not accepted, incl. Unique Paths II, Triangle, Perfect Squares.',
      template: 'State in words, then transition, base cases, iteration order. Write top-down with @cache first, then go bottom-up if needed.',
      problems: [
        ['unique-paths', 'Unique Paths', 'Medium', 4, 'resolve'],
        ['unique-paths-ii', 'Unique Paths II', 'Medium', 1, 'attempt'],
        ['decode-ways', 'Decode Ways', 'Medium', 1],
        ['partition-equal-subset-sum', 'Partition Equal Subset Sum', 'Medium', 1],
        ['house-robber-ii', 'House Robber II', 'Medium', 2],
        ['triangle', 'Triangle', 'Medium', 2, 'attempt'],
        ['coin-change-ii', 'Coin Change II', 'Medium', 2],
        ['minimum-path-sum', 'Minimum Path Sum', 'Medium', 3],
        ['perfect-squares', 'Perfect Squares', 'Medium', 3, 'attempt'],
        ['target-sum', 'Target Sum', 'Medium', 3],
        ['coin-change', 'Coin Change', 'Medium', 3, 'resolve'],
        ['integer-break', 'Integer Break', 'Medium', 4, 'attempt'],
        ['maximal-square', 'Maximal Square', 'Medium', 4],
        ['word-break', 'Word Break', 'Medium', 4, 'resolve'],
        ['longest-increasing-subsequence', 'Longest Increasing Subsequence', 'Medium', 4, 'resolve'],
      ],
    },
    {
      id: 'dp-2',
      name: 'DP II: Strings, Intervals, State Machines',
      why: 'Edit Distance and Longest Common Subsequence are not yet solved.',
      template: 'Two strings: dp over (i, j) on suffixes. Interval DP: dp over (l, r), try every split point. State machine: one array per state.',
      problems: [
        ['longest-common-subsequence', 'Longest Common Subsequence', 'Medium', 1],
        ['edit-distance', 'Edit Distance', 'Medium', 1],
        ['longest-palindromic-subsequence', 'Longest Palindromic Subsequence', 'Medium', 2],
        ['best-time-to-buy-and-sell-stock-with-cooldown', 'Best Time to Buy and Sell Stock with Cooldown', 'Medium', 2],
        ['longest-palindromic-substring', 'Longest Palindromic Substring', 'Medium', 3, 'resolve'],
        ['interleaving-string', 'Interleaving String', 'Medium', 3],
        ['distinct-subsequences', 'Distinct Subsequences', 'Hard', 3],
        ['burst-balloons', 'Burst Balloons', 'Hard', 3],
        ['longest-valid-parentheses', 'Longest Valid Parentheses', 'Hard', 4],
        ['regular-expression-matching', 'Regular Expression Matching', 'Hard', 4],
        ['best-time-to-buy-and-sell-stock-iv', 'Best Time to Buy and Sell Stock IV', 'Hard', 4],
      ],
    },
  ];

  // Four mixed sets for timed mock OAs (90 minutes, 4 problems), none repeated from the topic lists.
  const mocks = [
    [
      ['find-all-anagrams-in-a-string', 'Find All Anagrams in a String', 'Medium'],
      ['asteroid-collision', 'Asteroid Collision', 'Medium'],
      ['number-of-enclaves', 'Number of Enclaves', 'Medium'],
      ['minimum-cost-for-tickets', 'Minimum Cost For Tickets', 'Medium'],
    ],
    [
      ['group-anagrams', 'Group Anagrams', 'Medium'],
      ['evaluate-reverse-polish-notation', 'Evaluate Reverse Polish Notation', 'Medium'],
      ['keys-and-rooms', 'Keys and Rooms', 'Medium'],
      ['minimum-number-of-refueling-stops', 'Minimum Number of Refueling Stops', 'Hard'],
    ],
    [
      ['gas-station', 'Gas Station', 'Medium'],
      ['decode-string', 'Decode String', 'Medium'],
      ['snakes-and-ladders', 'Snakes and Ladders', 'Medium'],
      ['count-of-smaller-numbers-after-self', 'Count of Smaller Numbers After Self', 'Hard'],
    ],
    [
      ['majority-element-ii', 'Majority Element II', 'Medium'],
      ['car-fleet', 'Car Fleet', 'Medium'],
      ['as-far-from-land-as-possible', 'As Far from Land as Possible', 'Medium'],
      ['minimum-difficulty-of-a-job-schedule', 'Minimum Difficulty of a Job Schedule', 'Hard'],
    ],
  ];

  const plans = [
    { days: 10, name: 'Sprint', maxTier: 1, blurb: 'One essential problem set per weak area. Use it when an OA is days away.' },
    { days: 20, name: 'Core', maxTier: 2, blurb: 'Every weak pattern to a working level, with a review day and two mock OAs.' },
    { days: 30, name: 'Solid', maxTier: 3, blurb: 'Interview-ready depth: unsolved attempts revisited, Hards introduced, three mock OAs.' },
    { days: 45, name: 'Complete', maxTier: 4, blurb: 'The full list, including advanced Hards, with alternating contest and mock days.' },
  ];

  const profile = {
    asOf: '17 Dec 2026',
    solved: { all: 644, easy: 440, medium: 185, hard: 19 },
    acceptance: { easy: 69, medium: 56, hard: 44 },
    attemptedUnsolved: 66,
    contests: 0,
    url: 'https://leetcode.com/u/HRISHIKESHS/',
  };

  // Flatten problems with topic info
  const problems = [];
  topics.forEach((t, ti) => {
    t.problems.forEach(([slug, title, diff, tier, note]) => {
      problems.push({ slug, title, diff, tier, note: note || '', topic: t.id, topicName: t.name, topicIndex: ti });
    });
  });

  window.DSA = { topics, mocks, plans, profile, problems };
})();
