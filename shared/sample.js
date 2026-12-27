// The built-in sample course. The notes, questions and prepared lessons were
// written for this app, so they can be shared freely. public/sample.pdf holds the
// same notes as pages, so guests see how a card links back to its source.
// Prepared lessons are used for the sample course only, when live AI is not
// available. The app labels them as prepared.
import { figureText, pageMark, pictureMark } from './source.js'

export const SAMPLE_MATERIAL = 'sample-notes'
export const SAMPLE_PICTURE = '5a3b1e000001'

export const SAMPLE_PAGES = [
  { page: 2, heading: '1. AVL trees: the balance rule', blocks: [
    'An AVL tree is a binary search tree that keeps itself balanced. The balance factor of a node is the height of its left subtree minus the height of its right subtree. An empty tree has height 0 and a single node has height 1.',
    'In an AVL tree every node has a balance factor of -1, 0 or +1. This keeps the height at O(log n), so search, insertion and deletion take O(log n) in the worst case. A plain binary search tree can become a chain, where they take O(n).',
    '[Diagram: AVL tree with balance factors]\nRoot 40 has balance factor +1, left child 20 and right child 50. Node 20 has balance factor 0, left child 10 and right child 30. Nodes 10, 30 and 50 are leaves with balance factor 0.',
  ] },
  { page: 3, heading: '2. AVL trees: rotations', blocks: [
    'After an insertion, walk back up from the new node and update the balance factors. The first node that reaches +2 or -2 is fixed with a rotation.',
    'Left-left case: the node is +2 and its left child is +1. One right rotation fixes it. The left child moves up, the node becomes its right child, and the old right subtree of the left child becomes the left subtree of the node.',
    'Left-right case: the node is +2 and its left child is -1. Rotate the left child to the left first, then rotate the node to the right. The right-right and right-left cases are mirror images. A rotation takes O(1) and keeps the search order.',
    '[Diagram: right rotation at 30]\nBefore: root 30 has balance factor +2 and left child 20. Node 20 has balance factor +1 and left child 10. After: root 20 has left child 10 and right child 30, and every balance factor is 0.',
  ] },
  { page: 4, heading: '3. Binary heaps: the array layout', blocks: [
    'A max-heap is a complete binary tree in which every parent is at least as large as its children. It is stored in an array, with no pointers.',
    'For the node at index i, counting from 0: the left child is at 2i + 1, the right child is at 2i + 2, and the parent is at (i - 1) // 2, where // divides and rounds down.',
    'The largest key is always at index 0. A heap is not sorted: siblings can be in any order.',
    '[Diagram: max-heap and its array]\nRoot 90 at index 0 has children 70 at index 1 and 60 at index 2. Node 70 has children 30 at index 3 and 50 at index 4. Node 60 has left child 20 at index 5. The array is [90, 70, 60, 30, 50, 20].',
  ] },
  { page: 5, heading: '4. Binary heaps: insertion', blocks: [
    'To insert, put the new key at the end of the array, then sift it up: swap it with its parent while the parent is smaller. The path to the root has at most about log n steps, so insertion is O(log n).',
    '```\ndef insert(heap, key):\n    heap.append(key)\n    i = len(heap) - 1\n    while i > 0 and heap[(i - 1) // 2] < heap[i]:\n        p = (i - 1) // 2\n        heap[p], heap[i] = heap[i], heap[p]\n        i = p\n```',
    '[Table: inserting 80]\nStep | Array | What happens\nAppend | [90, 70, 60, 30, 50, 20, 80] | 80 is at index 6 and its parent is 60\nSwap | [90, 70, 80, 30, 50, 20, 60] | 80 is at index 2 and its parent is 90\nStop | [90, 70, 80, 30, 50, 20, 60] | 90 is larger, so the loop ends',
  ] },
  { page: 6, heading: '5. Dijkstra: shortest paths', blocks: [
    'Dijkstra finds the shortest path from one source to every other node when no edge weight is negative. Start with distance 0 for the source and infinity for the rest.',
    'Repeatedly take the unsettled node u with the smallest distance and settle it. Then relax each edge from u to v with weight w: if dist[u] + w < dist[v], set dist[v] to dist[u] + w. With a binary heap this takes O((V + E) log V).',
    '[Diagram: weighted directed graph]\nEdges: A to B weight 4, A to C weight 1, C to B weight 2, B to D weight 1, C to D weight 5. The source is A.',
    '[Table: distances after each node is settled]\nSettled | A | B | C | D\nA | 0 | 4 | 1 | infinity\nC | 0 | 3 | 1 | 6\nB | 0 | 3 | 1 | 4\nD | 0 | 3 | 1 | 4',
  ] },
  { page: 7, heading: '6. Dijkstra: why negative edges break it', blocks: [
    'Dijkstra settles a node once and never changes it again. That is safe only if a longer route can never become shorter later. A negative edge breaks this.',
    'In the diagram, B is settled at distance 2, before C at distance 5. The route A to C to B costs 5 - 4 = 1, which is shorter, but B is already settled, so the answer for B is wrong.',
    'Use Bellman-Ford instead. It relaxes every edge V - 1 times, so it takes O(VE). If one more pass still improves a distance, the graph has a negative cycle.',
    '[Diagram: graph with a negative edge]\nEdges: A to B weight 2, A to C weight 5, C to B weight -4. The source is A.',
  ] },
  { page: 8, heading: '7. 0/1 knapsack: the recurrence', blocks: [
    'There are n items. Item i has weight w[i] and value v[i], and the bag holds a total weight of W. Each item is taken whole or left behind.',
    'Let K[i][c] be the best value using the first i items with capacity c. Either skip item i, or take it if it fits, and keep the better result.',
    '```\nK[0][c] = 0\nK[i][c] = K[i-1][c]                              if w[i] > c\nK[i][c] = max(K[i-1][c], v[i] + K[i-1][c-w[i]])  otherwise\n```',
    'Both choices look at row i - 1, because an item can be used only once.',
  ] },
  { page: 9, heading: '8. 0/1 knapsack: filling the table', blocks: [
    'Fill the table row by row. The answer is in the last cell, K[n][W].',
    '[Table: knapsack with W = 5]\nItem | c=0 | c=1 | c=2 | c=3 | c=4 | c=5\nnone | 0 | 0 | 0 | 0 | 0 | 0\n1 (w=1, v=1) | 0 | 1 | 1 | 1 | 1 | 1\n2 (w=3, v=4) | 0 | 1 | 1 | 4 | 5 | 5\n3 (w=4, v=5) | 0 | 1 | 1 | 4 | 5 | 6',
    'To find the items, walk back from the last cell. If a value differs from the one above it, that item was taken, so move left by its weight. Here items 3 and 1 are taken, for a value of 6.',
    'There are (n + 1)(W + 1) cells and each takes O(1), so the time is O(nW). This is pseudo-polynomial: it grows with the value of W, not with the number of bits needed to write W.',
  ] },
]

// Each topic is two pages, and each page is one card.
function topic(id, title, first, cards) {
  const pages = SAMPLE_PAGES.slice(first, first + 2)
  const segments = pages.flatMap((p) => p.blocks.map((text) => ({ page: p.page, text })))
  return {
    id, title, sourceHeading: pages[0].heading, sourceText: segments.map((s) => s.text).join('\n'), materialId: SAMPLE_MATERIAL, segments,
    parts: cards.map((name, n) => ({ title: name, segments: segments.flatMap((s, i) => (s.page === pages[n].page ? [i] : [])) })),
    status: 'not_started', progress: { done: [], missed: [] },
  }
}
export const SAMPLE_TOPICS = [
  topic('d1', 'AVL trees', 0, ['Balance factors and the AVL rule', 'Fixing an imbalance with rotations']),
  topic('d2', 'Binary heaps', 2, ['Finding parents and children in the array', 'Inserting a key by sifting up']),
  topic('d3', 'Dijkstra’s algorithm', 4, ['Settling nodes and relaxing edges', 'Why negative edges break Dijkstra']),
  topic('d4', '0/1 knapsack', 6, ['The take-or-skip recurrence', 'Filling the table and reading the answer']),
]

const drawing = { kind: 'Diagram', title: 'binary search tree with keys 10 to 70', content: 'Root 50 has left child 30 and right child 70. Node 30 has left child 20 and right child 40. Node 20 has left child 10. Nodes 10, 40 and 70 are leaves.' }
export const SAMPLE_PAST_QUESTIONS = [
  { text: 'Insert the keys 30, 20 and 10, in that order, into an empty AVL tree. Show the balance factor that breaks the rule and the rotation that fixes it. (10 marks)', type: 'apply', verb: 'insert', parts: 2, marks: 10 },
  { text: 'Distinguish between a left-left and a left-right imbalance in an AVL tree, and state the rotations that fix each. (10 marks)', type: 'compare', verb: 'distinguish', parts: 2, marks: 10 },
  { text: 'The array [50, 30, 40, 10] is a max-heap. Insert 60 and give the array after each swap. (8 marks)', type: 'apply', verb: 'insert', parts: 1, marks: 8 },
  { text: 'Define the balance factor of a node. (3 marks)', type: 'define', verb: 'define', parts: 1, marks: 3 },
  { text: 'Trace Dijkstra’s algorithm from S on these directed edges: S to A 3, S to B 1, B to A 1, A to C 2, B to C 6. Give the distances after each node is settled. (15 marks)', type: 'apply', verb: 'trace', parts: 1, marks: 15 },
  { text: 'Explain, with an example, why Dijkstra’s algorithm can fail when an edge has a negative weight. (10 marks)', type: 'explain', verb: 'explain', parts: 2, marks: 10 },
  { text: 'Fill the 0/1 knapsack table for items of weight 2 and 3, with values 3 and 4, and capacity 5. State the items taken. (15 marks)', type: 'apply', verb: 'fill', parts: 2, marks: 15 },
  { text: '(a) Write the 0/1 knapsack recurrence. (b) Explain why its running time is called pseudo-polynomial. (10 marks)', type: 'explain', verb: 'explain', parts: 2, marks: 10 },
  { text: 'A heap is stored in an array that starts at index 0. Calculate the indices of the parent and both children of the node at index 7. (6 marks)', type: 'calculate', verb: 'calculate', parts: 1, marks: 6 },
  { text: 'Study the tree below. (a) Give the balance factor of every node. (b) Name the case, and the rotation that restores the balance. (12 marks)', type: 'apply', verb: 'study', parts: 2, marks: 12, figures: [drawing], pictures: [SAMPLE_PICTURE] },
]

export const SAMPLE_COURSE = {
  id: 'sample',
  name: 'Data Structures and Algorithms (sample)',
  examDate: null,
  minutesPerDay: 20,
  materials: [{
    id: SAMPLE_MATERIAL, title: 'Trees, heaps, graphs and dynamic programming', kind: 'pdf', pageCount: 9,
    text: SAMPLE_PAGES.map((p) => [pageMark(p.page), p.heading, ...p.blocks].join('\n\n')).join('\n'),
  }],
  topics: SAMPLE_TOPICS,
  pastQuestions: SAMPLE_PAST_QUESTIONS.map((q) => [...(q.pictures ?? []).map(pictureMark), q.text, ...(q.figures ?? []).map((f) => `\n${figureText(f)}`)].join('\n')).join('\n\n'),
  style: null,
  sessions: [],
}

const lesson = (card, keyTerm, checkQuestion, options, hints, expectedPoints) => ({ card, keyTerm, checkQuestion, options, correctIndex: 0, hints, expectedPoints })

// One entry per card, in the same order as the topic's parts.
// The first option is always the correct one here. The server shuffles them.
export const PREPARED_LESSONS = {
  d1: [{
    explain: lesson('The **balance factor** of a node is the height of its left subtree minus the height of its right subtree. In an AVL tree every node must have -1, 0 or +1. That keeps the height at O(log n), so searching never slows down to O(n).', 'balance factor',
      'A node’s left subtree has height 3 and its right subtree has height 1. What does this tell you?', ['Its balance factor is +2, so the AVL rule is broken', 'Its balance factor is -2, so the AVL rule is broken', 'Its balance factor is +1, so the tree is still AVL', 'Its balance factor is 4, so the tree must be rebuilt'],
      ['It is left minus right, in that order.', 'Work out 3 - 1, then check it against -1, 0 and +1.'], ['Left height minus right height', 'Allowed values: -1, 0, +1', 'Keeps the height at O(log n)']),
    simpler: lesson('Stand on any node. Count how many levels go down on the left, then on the right. Left minus right is the **balance factor**. In an AVL tree the two sides may differ by one level at most, everywhere in the tree.', 'balance factor',
      'Which set of balance factors could belong to an AVL tree?', ['+1, 0, 0, -1', '+2, 0, 0, 0', '0, -1, -2, 0', '+3, +1, 0, 0'],
      ['The two sides may differ by one level at most.', 'Reject any set with a number beyond -1 or +1.'], ['Count levels on each side', 'Left minus right', 'At most one level apart']),
    example: lesson('Look at the tree on the page. Node 40 has two levels on its left (20, then 10 and 30) and one on its right (50). Its **balance factor** is 2 - 1 = +1, which is allowed. Every other node has 0, so this is an AVL tree.', 'balance factor',
      'In the tree on the page, the key 5 is added below 10. What is the new balance factor of 40?', ['+2', '+1', '0', '-2'],
      ['How many levels does the left side of 40 have now?', 'The left has 3 levels: 20, 10, 5. The right still has 1.'], ['40 has 2 levels on the left and 1 on the right', '2 - 1 = +1 is allowed', 'Leaves have 0']),
    analogy: lesson('Think of a seesaw at every node, with the left and right subtrees on each end. The **balance factor** is the tilt. AVL allows a tiny tilt of one level either way. At two levels the seesaw has tipped, and the tree must be fixed there.', 'balance factor',
      'In this comparison, what does a seesaw that has tipped too far stand for?', ['A node with balance factor +2 or -2', 'A node with no children', 'A node with balance factor +1 or -1', 'A key that is not in the tree'],
      ['How much tilt does AVL allow?', 'One level is fine. What about two?'], ['Tilt stands for the balance factor', 'One level of tilt is allowed', 'Two levels must be fixed']),
    steps: lesson('**Step 1:** Find the height of the left subtree. An empty one is 0.\n**Step 2:** Find the height of the right subtree.\n**Step 3:** Subtract right from left. This is the **balance factor**.\n**Step 4:** If it is -1, 0 or +1 at every node, the tree is AVL.', 'balance factor',
      'A node has no left child, and its right child is a leaf. What is its balance factor?', ['-1', '+1', '0', '-2'],
      ['An empty subtree has height 0. A leaf has height 1.', 'Left minus right is 0 - 1.'], ['Height of left', 'Height of right', 'Subtract and check the range']),
  }, {
    explain: lesson('When a node reaches +2 and its left child is +1, that is the left-left case. One **right rotation** fixes it: the left child moves up and the node becomes its right child. If the left child is -1, rotate that child left first, then the node right.', 'right rotation',
      'A node has balance factor +2 and its left child has -1. What fixes it?', ['Rotate the left child left, then the node right', 'One right rotation at the node', 'One left rotation at the node', 'Rotate the left child right, then the node left'],
      ['The signs are different, so this is not the left-left case.', 'Left-right needs two rotations. The child goes first.'], ['Left-left: one right rotation', 'Left-right: child left, then node right', 'Other cases are mirror images']),
    simpler: lesson('Three keys in a straight line leaning left are too tall. Lift the middle one, and the top one drops down to its right. That is a **right rotation**. If the three keys make a zigzag, straighten the line first, then lift.', 'right rotation',
      'Three keys form a straight line leaning left. Which one ends up on top?', ['The middle key', 'The largest key', 'The smallest key', 'The key inserted last'],
      ['Which one has a smaller key and a larger key to sit on either side?', 'The one that is lifted sits between the other two.'], ['Straight line: lift the middle', 'The old top drops to the right', 'Zigzag: straighten first']),
    example: lesson('Insert 30, 20, 10. Node 30 now has +2 and node 20 has +1, so it is left-left. After a **right rotation** at 30, the root is 20, with 10 on the left and 30 on the right. Every balance factor is 0 again.', 'right rotation',
      'You insert 30, 10, 20 into an empty AVL tree. What is the root after rebalancing?', ['20', '30', '10', 'It stays unbalanced'],
      ['30, then 10, then 20 makes a zigzag.', 'Rotate 10 left, then 30 right. See which key is on top.'], ['30, 20, 10 gives +2 at 30', 'Right rotation at 30', '20 becomes the root']),
    analogy: lesson('Picture a mobile hanging from the ceiling with everything on its left. Hang it from the middle piece instead, and it settles level. A **right rotation** does this: the left child becomes the hanging point, and the old top swings down to its right.', 'right rotation',
      'In this comparison, what does the new hanging point stand for?', ['The left child that moves up', 'The node that was too tall on its left', 'The newest leaf', 'The right subtree of the old root'],
      ['Which node is on top after the rotation?', 'It was just below the old top, on the heavy side.'], ['Rehang from the middle', 'Left child moves up', 'Old top swings to the right']),
    steps: lesson('**Step 1:** Walk up from the new node to the first +2 or -2.\n**Step 2:** Look at the child on the heavy side.\n**Step 3:** Same sign: one **rotation** away from the heavy side.\n**Step 4:** Opposite sign: rotate the child first, then the node.', 'rotation',
      'A node is -2 and its right child is -1. What do you do?', ['One left rotation at the node', 'One right rotation at the node', 'Rotate the child right, then the node left', 'Nothing, because the signs match'],
      ['The signs match, so one rotation is enough.', 'It is heavy on the right, so rotate away from the right.'], ['Find the first +2 or -2', 'Compare signs', 'Same: one. Opposite: two']),
  }],
  d2: [{
    explain: lesson('A **max-heap** keeps every parent at least as large as its children, and needs only an array. For index i, the children are at 2i + 1 and 2i + 2, and the parent is at (i - 1) // 2. The largest key is always at index 0.', 'max-heap',
      'Where are the children of the node at index 4?', ['Indices 9 and 10', 'Indices 8 and 9', 'Indices 5 and 6', 'Indices 10 and 11'],
      ['Use 2i + 1 and 2i + 2.', '2 × 4 = 8. Now add 1, then add 2.'], ['Children: 2i + 1 and 2i + 2', 'Parent: (i - 1) // 2', 'Largest at index 0']),
    simpler: lesson('Read the tree like a page: top to bottom, left to right, and write each key into an array. That is how a **max-heap** is stored. A little arithmetic replaces pointers. Double the index and add 1 or 2 to go down.', 'max-heap',
      'Why does a heap need no pointers?', ['Positions of parents and children can be calculated', 'The array is always sorted', 'Every node has exactly two children', 'Each key stores its own index'],
      ['How do you get from a parent to its child?', 'You use a formula on the index.'], ['Written level by level', 'Arithmetic replaces pointers', 'Double, then add 1 or 2']),
    example: lesson('In [90, 70, 60, 30, 50, 20], take 70 at index 1. Its children are at 3 and 4: 30 and 50. Take 20 at index 5: its parent is at (5 - 1) // 2 = 2, which is 60. Each parent is larger, so this is a **max-heap**.', 'max-heap',
      'In [90, 70, 60, 30, 50, 20], what is the parent of 50?', ['70', '60', '90', '30'],
      ['50 is at index 4.', '(4 - 1) // 2 rounds down to 1. What is at index 1?'], ['70 has children 30 and 50', '20 has parent 60', 'Every parent is larger']),
    analogy: lesson('Think of a company chart listed in one line, level by level. In a **max-heap** each manager outranks the people directly below. But two people on the same level can be in any order, so the line is not sorted from top rank to bottom.', 'max-heap',
      'What does this comparison show about a heap?', ['Parents outrank children, but siblings have no fixed order', 'The array is sorted from largest to smallest', 'The left child is always larger than the right', 'Every level is sorted from left to right'],
      ['What is promised between a manager and the people below?', 'Nothing is promised between people on the same level.'], ['Parent outranks child', 'Siblings in any order', 'Not a sorted list']),
    steps: lesson('**Step 1:** Note the index i of the node, counting from 0.\n**Step 2:** Left child: 2i + 1.\n**Step 3:** Right child: 2i + 2.\n**Step 4:** Parent: subtract 1, halve, round down. In a **max-heap**, check that the parent is at least as large.', 'max-heap',
      'What is the index of the parent of the node at index 8?', ['3', '4', '7', '2'],
      ['Subtract 1 before you halve.', '7 halved is 3.5. Round down.'], ['Count from 0', '2i + 1 and 2i + 2', 'Subtract 1, halve, round down']),
  }, {
    explain: lesson('To insert, add the key at the end of the array, then **sift up**: swap it with its parent while the parent is smaller.\n```\nwhile i > 0 and heap[(i - 1) // 2] < heap[i]:\n    p = (i - 1) // 2\n    heap[p], heap[i] = heap[i], heap[p]\n    i = p\n```\nIt climbs one path to the root, so it takes O(log n).', 'sift up',
      'When does the `while` loop stop?', ['At the root, or when the parent is not smaller', 'Only when the key reaches the root', 'After exactly log n swaps', 'When the key has no children'],
      ['The loop has two conditions joined by `and`.', 'It ends when i is 0, or when the parent is large enough.'], ['Add at the end', 'Swap while the parent is smaller', 'O(log n)']),
    simpler: lesson('Put the new key in the next free spot at the bottom. If it is bigger than its parent, they trade places. Keep trading upwards until the parent is big enough or you reach the top. That climb is called **sift up**.', 'sift up',
      'Where does a new key go first?', ['At the end of the array', 'At index 0', 'Next to the closest key in size', 'At the parent of the last key'],
      ['The tree must stay complete, with no gaps.', 'Think of the next free spot at the bottom.'], ['Start at the bottom', 'Trade places while bigger', 'Stop when the parent is big enough']),
    example: lesson('Insert 80 into [90, 70, 60, 30, 50, 20]. It lands at index 6, below 60. 80 is larger, so they swap. Now 80 is at index 2, below 90. 90 is larger, so the **sift up** stops: [90, 70, 80, 30, 50, 20, 60].', 'sift up',
      'You insert 95 instead of 80. How many swaps happen?', ['2', '1', '3', '0'],
      ['Start at index 6 and compare with each parent.', 'It passes 60, then 90, and is then at the root.'], ['80 lands at index 6', 'Swaps with 60', 'Stops below 90']),
    analogy: lesson('A new player joins at the bottom of a ladder league and may only challenge the person directly above. Win, and they swap places. Lose, and the climbing stops. A key does the same as it **sifts up** a heap, and never plays anyone on another branch.', 'sift up',
      'In this comparison, why is insertion O(log n)?', ['The key only meets those on one path to the top', 'The key must meet every player once', 'The league is already sorted', 'Each win doubles the number of players'],
      ['How many levels does a heap of n keys have?', 'One challenge per level, and about log n levels.'], ['Starts at the bottom', 'Challenges only the one above', 'One path, about log n steps']),
    steps: lesson('**Step 1:** Append the key. Its index is len(heap) - 1.\n**Step 2:** Find the parent at (i - 1) // 2.\n**Step 3:** If the parent is smaller, swap and move i up.\n**Step 4:** Repeat this **sift up** until the parent is not smaller, or i is 0.', 'sift up',
      'A key at index 6 is larger than its parent. Where is it after one swap?', ['Index 2', 'Index 3', 'Index 5', 'Index 0'],
      ['It moves to where its parent was.', '(6 - 1) // 2 rounds down to 2.'], ['Append', 'Find the parent', 'Swap up until it stops']),
  }],
  d3: [{
    explain: lesson('Dijkstra always takes the unsettled node with the smallest distance and settles it. Then it **relaxes** each edge out of it: if dist[u] + w < dist[v], the distance to v is updated. With a binary heap it takes O((V + E) log V).', 'relaxes',
      'dist[u] is 6, the edge from u to v has weight 3, and dist[v] is 8. What happens when it is relaxed?', ['Nothing, because 9 is not less than 8', 'dist[v] becomes 9', 'dist[v] becomes 3', 'dist[u] becomes 8'],
      ['Work out dist[u] + w first.', '6 + 3 = 9. Is that less than 8?'], ['Settle the smallest distance', 'Relax its edges', 'Update only if shorter']),
    simpler: lesson('Keep a list of the best known distance to every place. Pick the closest place you have not finished with, and lock it in. Then ask: does going through it make any neighbour closer? If so, write the smaller number. That check is called **relaxing** an edge.', 'relaxing',
      'Which node does Dijkstra settle next?', ['The unsettled node with the smallest distance', 'The neighbour with the cheapest edge', 'The node with the most edges', 'The node added to the graph first'],
      ['It is about total distance from the source, not one edge.', 'Look for the smallest number among those not locked in.'], ['Keep best known distances', 'Lock in the closest', 'Update its neighbours']),
    example: lesson('On the page, start at A: B is 4 and C is 1. Settle C, the closest. Going through C, B costs 1 + 2 = 3, which beats 4, so **relaxing** updates it. D becomes 6. Settle B: D costs 3 + 1 = 4, which beats 6.', 'relaxing',
      'In the graph on the page, what is the shortest path from A to D?', ['A to C to B to D, cost 4', 'A to C to D, cost 6', 'A to B to D, cost 5', 'A to D, cost 1'],
      ['Follow which node last improved each distance.', 'D improved through B, and B improved through C.'], ['C is settled first', 'B drops from 4 to 3', 'D drops from 6 to 4']),
    analogy: lesson('You are planning bus trips from home. You always confirm the nearest unconfirmed stop first. From there, you check whether changing buses reaches another stop sooner than your current plan. If it does, you rewrite the plan. That rewriting is **relaxing**.', 'relaxing',
      'In this comparison, what does confirming a stop stand for?', ['Settling a node, so its distance is final', 'Relaxing an edge', 'Adding a new edge', 'Setting a distance to infinity'],
      ['After it is confirmed, does it change again?', 'It is the step where a distance becomes final.'], ['Confirm the nearest stop', 'Check routes through it', 'Rewrite if sooner']),
    steps: lesson('**Step 1:** Set the source to 0 and the rest to infinity.\n**Step 2:** Settle the unsettled node u with the smallest distance.\n**Step 3:** **Relax** each edge from u: keep the smaller of dist[v] and dist[u] + w.\n**Step 4:** Repeat until all are settled.', 'Relax',
      'After settling the source S with edges S to X 7 and S to Y 2, what is settled next?', ['Y, at distance 2', 'X, at distance 7', 'S again, at distance 0', 'Both together'],
      ['Compare the distances of the unsettled nodes.', 'Is 2 or 7 smaller?'], ['Source 0, rest infinity', 'Settle the smallest', 'Relax its edges and repeat']),
  }, {
    explain: lesson('Dijkstra never changes a settled node. That is safe only if longer routes cannot get shorter later. A **negative edge** breaks this, because a route that looks longer can end up cheaper. Use Bellman-Ford instead: it relaxes every edge V - 1 times, in O(VE).', 'negative edge',
      'Why can a negative edge give Dijkstra a wrong answer?', ['A settled node may have a cheaper route found later', 'Negative numbers cannot be stored in a heap', 'The algorithm never stops', 'The source distance becomes negative infinity'],
      ['Think about what “settled” means.', 'Settled distances are never changed, even if a better route appears.'], ['Settled means final', 'A negative edge can make a later route cheaper', 'Bellman-Ford handles it']),
    simpler: lesson('Dijkstra locks in the closest node, trusting that detours only cost more. With a **negative edge**, a detour can give you something back and end up cheaper. By then the node is locked, so the better route is ignored.', 'negative edge',
      'What does Dijkstra trust that is no longer true with a negative edge?', ['That going further never makes a route cheaper', 'That every node has an edge', 'That the graph has no cycles', 'That all weights are different'],
      ['Why is it normally safe to lock in the closest node?', 'Normally a detour can only add cost.'], ['Locks in the closest', 'Trusts detours cost more', 'A negative edge breaks that trust']),
    example: lesson('On the page, B is reached directly for 2 and is settled first. C costs 5, but the **negative edge** from C to B is -4, so A to C to B costs 5 - 4 = 1. That is cheaper than 2, but B is already settled.', 'negative edge',
      'In the graph on the page, what is the true shortest distance from A to B?', ['1', '2', '5', '-4'],
      ['Compare the direct route with the one through C.', '5 + (-4) = ?'], ['B is settled at 2', 'A to C to B costs 1', 'The better route comes too late']),
    analogy: lesson('You buy the cheapest ticket today and it can’t be refunded. Tomorrow you find a dearer ticket that comes with a large cashback, so it would have cost less. The cashback is the **negative edge**, and buying the ticket is settling the node.', 'negative edge',
      'In this comparison, what does the ticket that can’t be refunded stand for?', ['A settled node, whose distance can’t change', 'A negative edge', 'The source node', 'A node that can’t be reached'],
      ['Which part of Dijkstra is final?', 'Once done, it is never looked at again.'], ['No refund: settled', 'Cashback: negative edge', 'The cheaper option came too late']),
    steps: lesson('**Step 1:** Look for a **negative edge**. If there is none, Dijkstra is safe.\n**Step 2:** If there is one, use Bellman-Ford.\n**Step 3:** Relax every edge, V - 1 times.\n**Step 4:** Do one more pass. If a distance still improves, there is a negative cycle.', 'negative edge',
      'After V - 1 passes of Bellman-Ford, one more pass still improves a distance. What does that mean?', ['The graph has a negative cycle', 'The graph has no path to that node', 'Dijkstra should be used instead', 'The source was chosen wrongly'],
      ['Something keeps getting cheaper without end.', 'Going round a loop must keep reducing the cost.'], ['Check for negative edges', 'Bellman-Ford: V - 1 passes', 'Extra pass finds a negative cycle']),
  }],
  d4: [{
    explain: lesson('K[i][c] is the best value from the first i items with capacity c. For each item there are two choices: skip it, or take it if it fits. The **recurrence** keeps the better one:\n```\nK[i][c] = max(K[i-1][c], v[i] + K[i-1][c-w[i]])\n```\nBoth choices use row i - 1, so no item is used twice.', 'recurrence',
      'In the recurrence, what does `K[i-1][c-w[i]]` stand for?', ['The best value for the space left after taking item i', 'The value of item i alone', 'The best value when item i is skipped', 'The weight left in the bag'],
      ['Taking item i uses up w[i] of the capacity.', 'c - w[i] is the space left. What fills it?'], ['Skip or take', 'Keep the better', 'Row i - 1 means used once']),
    simpler: lesson('Go through the items one at a time and ask: leave it, or take it? If you take it, you earn its value but have less space for the earlier items. The **recurrence** works out both and keeps the bigger number. If it doesn’t fit, you must leave it.', 'recurrence',
      'Item i weighs 6 and the capacity c is 4. What is K[i][c]?', ['The same as K[i-1][c]', 'v[i]', '0', 'v[i] + K[i-1][c]'],
      ['Does the item fit?', 'If you must leave it, the best is whatever the earlier items gave.'], ['Leave it or take it', 'Taking uses space', 'Too heavy means leave it']),
    example: lesson('Take item 2 with weight 3 and value 4, and capacity 4. Skipping gives K[1][4] = 1. Taking gives 4 + K[1][1] = 4 + 1 = 5. The **recurrence** keeps the larger, so K[2][4] = 5.', 'recurrence',
      'Item 3 has weight 4 and value 5. K[2][5] = 5 and K[2][1] = 1. What is K[3][5]?', ['6', '5', '10', '1'],
      ['Compare skipping with taking.', 'Taking gives 5 + K[2][1].'], ['Skip gives 1', 'Take gives 4 + 1 = 5', 'Keep 5']),
    analogy: lesson('You pack for a trip with a strict weight limit. For each thing you ask: is the bag better with it, plus the best use of the space left, or without it? The **recurrence** asks this for every item and every size of bag.', 'recurrence',
      'In this comparison, why does the recurrence look back at row i - 1 when you take an item?', ['You own only one of each thing', 'Earlier items are always lighter', 'The bag gets bigger each time', 'The items must be sorted by value'],
      ['Could you pack the same thing twice?', 'Row i - 1 holds only the things before this one.'], ['With it or without it', 'Best use of the space left', 'Only one of each']),
    steps: lesson('**Step 1:** Skipping item i gives K[i-1][c].\n**Step 2:** If w[i] > c, it can’t fit, so use Step 1.\n**Step 3:** Otherwise, taking it gives v[i] + K[i-1][c - w[i]].\n**Step 4:** The **recurrence** keeps the larger of the two.', 'recurrence',
      'Skipping gives 7. Taking gives 3 + 5. What goes in the cell?', ['8', '7', '15', '3'],
      ['Work out the value of taking first.', '3 + 5 = 8. Which is larger, 7 or 8?'], ['Work out skip', 'Check that it fits', 'Work out take, keep the larger']),
  }, {
    explain: lesson('Fill the table row by row. The answer is the last cell, K[n][W]. Each of the (n + 1)(W + 1) cells takes O(1), so the time is O(nW). This is **pseudo-polynomial**: it grows with the value of W, not with the number of bits needed to write it.', 'pseudo-polynomial',
      'Why is O(nW) called pseudo-polynomial?', ['It grows with the value of W, not the bits in W', 'It is only correct for small n', 'It uses a table and not recursion', 'W is always smaller than n'],
      ['Adding one bit can double W.', 'Compare the size of the number with the length of writing it.'], ['Answer in K[n][W]', 'O(nW) time', 'Grows with the value of W']),
    simpler: lesson('The table has a row for each item and a column for each bag size. Fill it from the top left, and the bottom right is your answer. A bag size with one more digit means ten times more columns. That is why the time is called **pseudo-polynomial**.', 'pseudo-polynomial',
      'W changes from 100 to 1000. What happens to the work?', ['It grows about 10 times', 'It stays about the same', 'It grows by one step', 'It doubles'],
      ['How many more columns are there?', 'There is one column for each size up to W.'], ['Rows are items, columns are sizes', 'Answer at the bottom right', 'Bigger W means more columns']),
    example: lesson('On the page, the last cell is 6. Above it is 5, so item 3 was taken. Move left by its weight, 4, to c = 1. The cell there equals the one above for item 2, so skip it. Item 1 was taken. This **trace back** gives items 3 and 1.', 'trace back',
      'While tracing back, a cell has the same value as the one directly above it. What does that mean?', ['That item was not needed', 'That item was taken', 'The table has a mistake', 'The bag is full'],
      ['The cell above is the best value without that item.', 'If the item adds nothing, it was left out.'], ['6 differs from 5: item 3 taken', 'Move left by its weight', 'Items 3 and 1']),
    analogy: lesson('Filling the table is like writing a price list for every bag size. The **trace back** is like reading a receipt from the bottom up: whenever the total changed, something was added. You then take away its weight and keep reading.', 'trace back',
      'In this comparison, what does a change in the total stand for?', ['An item that was taken', 'An item that was too heavy', 'The end of the table', 'A smaller bag'],
      ['Why would a receipt total go up?', 'Something was added at that line.'], ['Price list: the table', 'Receipt: trace back', 'A change means an item was taken']),
    steps: lesson('**Step 1:** Fill the first row with 0.\n**Step 2:** Fill each row from left to right with the recurrence.\n**Step 3:** Read the answer in K[n][W].\n**Step 4:** **Trace back**: if a cell differs from the one above, take that item and move left by its weight.', 'Trace back',
      'You trace back from column 7 and take an item of weight 3. Which column do you look at next?', ['Column 4', 'Column 3', 'Column 6', 'Column 7'],
      ['Taking the item uses some of the capacity.', '7 - 3 = ?'], ['First row is 0', 'Fill row by row', 'Differs from above: taken']),
  }],
}

const q = (question, type, marks, markingPoints, styleReason, matchedQuestion, hints, modelAnswer) => ({ question, type, marks, markingPoints, styleReason, matchedQuestion, hints, modelAnswer })

// "generic" ignores the lecturer. "styled" follows the past question whose number is given.
export const PREPARED_QUESTIONS = {
  d1: {
    generic: q('What is an AVL tree?', 'define', 5, ['It is a binary search tree that keeps itself balanced', 'Every balance factor is -1, 0 or +1'], '', null,
      ['It asks for a definition with the rule that makes it special.', 'Say what kind of tree it is, then give the rule every node must follow.', 'Look at “1. AVL trees: the balance rule”.'],
      'An AVL tree is a binary search tree that keeps itself balanced. Every node has a balance factor (left height minus right height) of -1, 0 or +1, so its height stays O(log n).'),
    styled: q('Insert the keys 10, 20 and 15, in that order, into an empty AVL tree. Show the balance factor that breaks the rule and the rotations that fix it. (10 marks)', 'apply', 10, ['Node 10 reaches a balance factor of -2', 'Its right child 20 has a balance factor of +1', 'It is the right-left case', 'Rotate 20 right, then 10 left', 'The root is 15, with children 10 and 20'], 'Your lecturer often gives small inputs and asks you to work through them.', 0,
      ['It wants you to build the tree, find the node that breaks the rule, and fix it.', 'Insert one key at a time. Write the balance factors after the third, then name the case and the rotations.', 'Look at “2. AVL trees: rotations”, especially the mirror-image cases.'],
      'Insert 10, then 20 as its right child, then 15 as the left child of 20. Node 10 has no left subtree and a right subtree of height 2, so its balance factor is 0 - 2 = -2. Node 20 has +1, so this is the right-left case. Rotate 20 to the right, which puts 15 above it, then rotate 10 to the left. The root is now 15, with left child 10 and right child 20, and every balance factor is 0.'),
  },
  d2: {
    generic: q('What is a max-heap?', 'define', 5, ['It is a complete binary tree', 'Every parent is at least as large as its children'], '', null,
      ['It asks for a definition: the shape and the rule.', 'Give the kind of tree first, then the rule between parents and children.', 'Look at “3. Binary heaps: the array layout”.'],
      'A max-heap is a complete binary tree in which every parent is at least as large as its children. It is stored in an array, with the largest key at index 0.'),
    styled: q('The array [80, 50, 70, 20, 40] is a max-heap. Insert 90 and give the array after each swap. (8 marks)', 'apply', 8, ['90 is appended at index 5', 'It swaps with 70, giving [80, 50, 90, 20, 40, 70]', 'It swaps with 80, giving [90, 50, 80, 20, 40, 70]', 'It stops because it is at the root'], 'Your lecturer often gives an array and asks for every step.', 2,
      ['It wants the array written out each time something moves.', 'Append first, find the parent with (i - 1) // 2, and write the array after each swap.', 'Look at the table in “4. Binary heaps: insertion”.'],
      'Append 90 at index 5: [80, 50, 70, 20, 40, 90]. Its parent is at (5 - 1) // 2 = 2, which is 70. 70 is smaller, so swap: [80, 50, 90, 20, 40, 70]. Now 90 is at index 2 and its parent is 80 at index 0. 80 is smaller, so swap: [90, 50, 80, 20, 40, 70]. 90 is at the root, so it stops.'),
  },
  d3: {
    generic: q('What does it mean to relax an edge?', 'define', 5, ['Compare dist[u] + w with dist[v]', 'Update dist[v] if the new route is shorter'], '', null,
      ['It asks what the algorithm does with one edge.', 'Write the comparison, then what happens if it is true.', 'Look at “5. Dijkstra: shortest paths”, second paragraph.'],
      'To relax an edge from u to v with weight w is to check whether dist[u] + w is less than dist[v]. If it is, dist[v] is set to dist[u] + w, because going through u is shorter.'),
    styled: q('Trace Dijkstra’s algorithm from P on these directed edges: P to Q 7, P to R 2, R to Q 3, Q to T 1, R to T 8. Give the distances after each node is settled. (15 marks)', 'apply', 15, ['After P: Q is 7, R is 2 and T is infinity', 'R is settled next, at 2', 'After R: Q is 5 and T is 10', 'Q is settled next, at 5', 'After Q: T is 6', 'T is settled last, at 6'], 'Your lecturer often gives a small graph and asks for a full trace.', 4,
      ['It wants one line of distances for each node you settle.', 'Draw a table with a column for each node. Settle the smallest each time and relax its edges.', 'Look at the table in “5. Dijkstra: shortest paths”.'],
      'Start with P = 0 and the rest infinity. Settle P: Q = 7, R = 2, T = infinity. Settle R, the smallest: Q = 2 + 3 = 5, T = 2 + 8 = 10. Settle Q at 5: T = 5 + 1 = 6. Settle T at 6. The final distances are P = 0, Q = 5, R = 2 and T = 6.'),
  },
  d4: {
    generic: q('What does K[i][c] stand for in the 0/1 knapsack problem?', 'define', 5, ['The best value possible', 'Using the first i items', 'With capacity c'], '', null,
      ['It asks for the meaning of one cell in the table.', 'Say what is being maximised, then what i and c limit.', 'Look at “7. 0/1 knapsack: the recurrence”, second paragraph.'],
      'K[i][c] is the best total value that can be reached using only the first i items when the bag holds a weight of c.'),
    styled: q('Fill the 0/1 knapsack table for items of weight 1 and 2, with values 2 and 3, and capacity 3. State the items taken. (15 marks)', 'apply', 15, ['The first row is all 0', 'The row for item 1 is 0, 2, 2, 2', 'The row for item 2 is 0, 2, 3, 5', 'The best value is 5', 'Both items are taken'], 'Your lecturer often asks you to fill a table, then read the answer from it.', 6,
      ['There are two jobs: fill the table, then find which items were used.', 'Use columns 0 to 3 and one row for each item. Then walk back from the last cell.', 'Look at the table in “8. 0/1 knapsack: filling the table”.'],
      'With columns c = 0 to 3, the first row is 0, 0, 0, 0. Item 1 (weight 1, value 2) gives 0, 2, 2, 2. Item 2 (weight 2, value 3) gives 0, 2, 3, 5, because at c = 3 taking it gives 3 + K[1][1] = 3 + 2 = 5. The best value is 5. It differs from the 2 above it, so item 2 was taken. Moving left by 2 to c = 1, the 2 differs from the 0 above it, so item 1 was taken too.'),
  },
}
