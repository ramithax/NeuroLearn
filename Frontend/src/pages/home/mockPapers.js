export const mockPapers = {
  "cs": [
    {
      "id": "cs-1",
      "title": "Model Paper 01",
      "difficulty": "Foundational",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which structure follows LIFO?",
          "options": [
            "Stack",
            "Graph",
            "Array",
            "Queue"
          ],
          "answer": 0,
          "explanation": "Correct answer: Stack."
        },
        {
          "id": 2,
          "question": "Which structure follows FIFO?",
          "options": [
            "Hash table",
            "Queue",
            "Trie",
            "Graph"
          ],
          "answer": 1,
          "explanation": "Correct answer: Queue."
        },
        {
          "id": 3,
          "question": "Which structure stores key-value mappings?",
          "options": [
            "Hash table",
            "Union-find",
            "Graph",
            "Min heap"
          ],
          "answer": 0,
          "explanation": "Correct answer: Hash table."
        },
        {
          "id": 4,
          "question": "Which structure consists of nodes linked by references?",
          "options": [
            "Hash table",
            "Min heap",
            "Stack",
            "Linked list"
          ],
          "answer": 3,
          "explanation": "Correct answer: Linked list."
        },
        {
          "id": 5,
          "question": "Which structure represents hierarchical parent-child relationships?",
          "options": [
            "Queue",
            "Hash table",
            "Tree",
            "Trie"
          ],
          "answer": 2,
          "explanation": "Correct answer: Tree."
        },
        {
          "id": 6,
          "question": "Which structure consists of vertices and edges?",
          "options": [
            "Tree",
            "Graph",
            "Trie",
            "Union-find"
          ],
          "answer": 1,
          "explanation": "Correct answer: Graph."
        },
        {
          "id": 7,
          "question": "Which structure provides indexed access to contiguous elements?",
          "options": [
            "Union-find",
            "Stack",
            "Queue",
            "Array"
          ],
          "answer": 3,
          "explanation": "Correct answer: Array."
        },
        {
          "id": 8,
          "question": "Which structure efficiently retrieves the minimum element?",
          "options": [
            "Tree",
            "Union-find",
            "Queue",
            "Min heap"
          ],
          "answer": 3,
          "explanation": "Correct answer: Min heap."
        },
        {
          "id": 9,
          "question": "Which structure stores strings by shared prefixes?",
          "options": [
            "Trie",
            "Array",
            "Queue",
            "Min heap"
          ],
          "answer": 0,
          "explanation": "Correct answer: Trie."
        },
        {
          "id": 10,
          "question": "Which structure tracks disjoint sets for connectivity?",
          "options": [
            "Trie",
            "Array",
            "Hash table",
            "Union-find"
          ],
          "answer": 3,
          "explanation": "Correct answer: Union-find."
        }
      ]
    },
    {
      "id": "cs-2",
      "title": "Model Paper 02",
      "difficulty": "Intermediate",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is binary search time complexity on a sorted array?",
          "options": [
            "n−1",
            "O(log n)",
            "n!",
            "2ⁿ"
          ],
          "answer": 1,
          "explanation": "Correct answer: O(log n)."
        },
        {
          "id": 2,
          "question": "What is linear search worst-case time complexity?",
          "options": [
            "O(n)",
            "2^(h+1)−1",
            "O(n²)",
            "O(1)"
          ],
          "answer": 0,
          "explanation": "Correct answer: O(n)."
        },
        {
          "id": 3,
          "question": "What is selection sort worst-case time complexity?",
          "options": [
            "n(n−1)/2",
            "O(n²)",
            "O(log n)",
            "O(n log n)"
          ],
          "answer": 1,
          "explanation": "Correct answer: O(n²)."
        },
        {
          "id": 4,
          "question": "What is array index access time complexity?",
          "options": [
            "n!",
            "2^(h+1)−1",
            "O(n²)",
            "O(1)"
          ],
          "answer": 3,
          "explanation": "Correct answer: O(1)."
        },
        {
          "id": 5,
          "question": "What is merge sort worst-case time complexity?",
          "options": [
            "O(n)",
            "O(n log n)",
            "2ⁿ",
            "n!"
          ],
          "answer": 1,
          "explanation": "Correct answer: O(n log n)."
        },
        {
          "id": 6,
          "question": "What is the number of subsets of n distinct elements?",
          "options": [
            "O(n²)",
            "O(log n)",
            "n−1",
            "2ⁿ"
          ],
          "answer": 3,
          "explanation": "Correct answer: 2ⁿ."
        },
        {
          "id": 7,
          "question": "What is the number of permutations of n distinct elements?",
          "options": [
            "n!",
            "O(n)",
            "2ⁿ",
            "2^(h+1)−1"
          ],
          "answer": 0,
          "explanation": "Correct answer: n!."
        },
        {
          "id": 8,
          "question": "What is the maximum number of edges in a simple undirected graph with n vertices?",
          "options": [
            "2ⁿ",
            "n!",
            "O(log n)",
            "n(n−1)/2"
          ],
          "answer": 3,
          "explanation": "Correct answer: n(n−1)/2."
        },
        {
          "id": 9,
          "question": "How many edges does a tree with n vertices have?",
          "options": [
            "n−1",
            "O(1)",
            "n!",
            "2ⁿ"
          ],
          "answer": 0,
          "explanation": "Correct answer: n−1."
        },
        {
          "id": 10,
          "question": "How many elements can a perfect binary tree of height h (root height 0) contain?",
          "options": [
            "2ⁿ",
            "n!",
            "O(n²)",
            "2^(h+1)−1"
          ],
          "answer": 3,
          "explanation": "Correct answer: 2^(h+1)−1."
        }
      ]
    },
    {
      "id": "cs-3",
      "title": "Model Paper 03",
      "difficulty": "Advanced",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which algorithm finds shortest paths with nonnegative edge weights?",
          "options": [
            "Breadth-first search",
            "Dijkstra's algorithm",
            "Quicksort",
            "Bellman–Ford algorithm"
          ],
          "answer": 1,
          "explanation": "Correct answer: Dijkstra's algorithm."
        },
        {
          "id": 2,
          "question": "Which algorithm finds shortest paths in an unweighted graph?",
          "options": [
            "Breadth-first search",
            "Bellman–Ford algorithm",
            "Merge sort",
            "Quicksort"
          ],
          "answer": 0,
          "explanation": "Correct answer: Breadth-first search."
        },
        {
          "id": 3,
          "question": "Which traversal explores a path deeply before backtracking?",
          "options": [
            "Bellman–Ford algorithm",
            "Dijkstra's algorithm",
            "Prim's algorithm",
            "Depth-first search"
          ],
          "answer": 3,
          "explanation": "Correct answer: Depth-first search."
        },
        {
          "id": 4,
          "question": "Which algorithm constructs an MST by sorting edges?",
          "options": [
            "Floyd–Warshall algorithm",
            "Kruskal's algorithm",
            "Dijkstra's algorithm",
            "Breadth-first search"
          ],
          "answer": 1,
          "explanation": "Correct answer: Kruskal's algorithm."
        },
        {
          "id": 5,
          "question": "Which algorithm finds shortest paths allowing negative edges but no reachable negative cycles?",
          "options": [
            "Depth-first search",
            "Knuth–Morris–Pratt algorithm",
            "Bellman–Ford algorithm",
            "Merge sort"
          ],
          "answer": 2,
          "explanation": "Correct answer: Bellman–Ford algorithm."
        },
        {
          "id": 6,
          "question": "Which algorithm computes all-pairs shortest paths via intermediate vertices?",
          "options": [
            "Breadth-first search",
            "Quicksort",
            "Floyd–Warshall algorithm",
            "Dijkstra's algorithm"
          ],
          "answer": 2,
          "explanation": "Correct answer: Floyd–Warshall algorithm."
        },
        {
          "id": 7,
          "question": "Which algorithm sorts by repeatedly partitioning around a pivot?",
          "options": [
            "Kruskal's algorithm",
            "Merge sort",
            "Prim's algorithm",
            "Quicksort"
          ],
          "answer": 3,
          "explanation": "Correct answer: Quicksort."
        },
        {
          "id": 8,
          "question": "Which algorithm sorts by merging sorted halves?",
          "options": [
            "Depth-first search",
            "Merge sort",
            "Quicksort",
            "Breadth-first search"
          ],
          "answer": 1,
          "explanation": "Correct answer: Merge sort."
        },
        {
          "id": 9,
          "question": "Which algorithm finds a pattern using a prefix failure table?",
          "options": [
            "Floyd–Warshall algorithm",
            "Depth-first search",
            "Knuth–Morris–Pratt algorithm",
            "Prim's algorithm"
          ],
          "answer": 2,
          "explanation": "Correct answer: Knuth–Morris–Pratt algorithm."
        },
        {
          "id": 10,
          "question": "Which algorithm constructs an MST by growing a connected tree?",
          "options": [
            "Prim's algorithm",
            "Dijkstra's algorithm",
            "Breadth-first search",
            "Depth-first search"
          ],
          "answer": 0,
          "explanation": "Correct answer: Prim's algorithm."
        }
      ]
    }
  ],
  "bio": [
    {
      "id": "bio-1",
      "title": "Model Paper 01",
      "difficulty": "Foundational",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which organelle produces most ATP during aerobic respiration?",
          "options": [
            "Plasma membrane",
            "Golgi apparatus",
            "Mitochondrion",
            "Rough endoplasmic reticulum"
          ],
          "answer": 2,
          "explanation": "Correct answer: Mitochondrion."
        },
        {
          "id": 2,
          "question": "Which organelle carries out protein synthesis?",
          "options": [
            "Mitochondrion",
            "Ribosome",
            "Plasma membrane",
            "Chloroplast"
          ],
          "answer": 1,
          "explanation": "Correct answer: Ribosome."
        },
        {
          "id": 3,
          "question": "Which organelle modifies and sorts proteins for secretion?",
          "options": [
            "Golgi apparatus",
            "Rough endoplasmic reticulum",
            "Nucleus",
            "Lysosome"
          ],
          "answer": 0,
          "explanation": "Correct answer: Golgi apparatus."
        },
        {
          "id": 4,
          "question": "Which organelle contains digestive enzymes in animal cells?",
          "options": [
            "Lysosome",
            "Peroxisome",
            "Rough endoplasmic reticulum",
            "Smooth endoplasmic reticulum"
          ],
          "answer": 0,
          "explanation": "Correct answer: Lysosome."
        },
        {
          "id": 5,
          "question": "Which organelle performs photosynthesis?",
          "options": [
            "Rough endoplasmic reticulum",
            "Chloroplast",
            "Ribosome",
            "Peroxisome"
          ],
          "answer": 1,
          "explanation": "Correct answer: Chloroplast."
        },
        {
          "id": 6,
          "question": "Which organelle houses most eukaryotic DNA?",
          "options": [
            "Smooth endoplasmic reticulum",
            "Peroxisome",
            "Nucleus",
            "Ribosome"
          ],
          "answer": 2,
          "explanation": "Correct answer: Nucleus."
        },
        {
          "id": 7,
          "question": "Which structure regulates transport into and out of a cell?",
          "options": [
            "Plasma membrane",
            "Mitochondrion",
            "Golgi apparatus",
            "Peroxisome"
          ],
          "answer": 0,
          "explanation": "Correct answer: Plasma membrane."
        },
        {
          "id": 8,
          "question": "Which organelle synthesizes many membrane lipids?",
          "options": [
            "Smooth endoplasmic reticulum",
            "Mitochondrion",
            "Plasma membrane",
            "Chloroplast"
          ],
          "answer": 0,
          "explanation": "Correct answer: Smooth endoplasmic reticulum."
        },
        {
          "id": 9,
          "question": "Which organelle has ribosomes attached to its surface?",
          "options": [
            "Ribosome",
            "Smooth endoplasmic reticulum",
            "Chloroplast",
            "Rough endoplasmic reticulum"
          ],
          "answer": 3,
          "explanation": "Correct answer: Rough endoplasmic reticulum."
        },
        {
          "id": 10,
          "question": "Which organelle breaks down hydrogen peroxide using catalase?",
          "options": [
            "Peroxisome",
            "Nucleus",
            "Rough endoplasmic reticulum",
            "Mitochondrion"
          ],
          "answer": 0,
          "explanation": "Correct answer: Peroxisome."
        }
      ]
    },
    {
      "id": "bio-2",
      "title": "Model Paper 02",
      "difficulty": "Intermediate",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which DNA base pairs with adenine?",
          "options": [
            "Replication",
            "Translation",
            "Thymine",
            "Transcription"
          ],
          "answer": 2,
          "explanation": "Correct answer: Thymine."
        },
        {
          "id": 2,
          "question": "Which DNA base pairs with guanine?",
          "options": [
            "Transcription",
            "Ribose",
            "Cytosine",
            "Phosphodiester bond"
          ],
          "answer": 2,
          "explanation": "Correct answer: Cytosine."
        },
        {
          "id": 3,
          "question": "Which RNA base replaces thymine?",
          "options": [
            "Phosphodiester bond",
            "Cytosine",
            "Uracil",
            "Thymine"
          ],
          "answer": 2,
          "explanation": "Correct answer: Uracil."
        },
        {
          "id": 4,
          "question": "Which sugar occurs in RNA?",
          "options": [
            "Ribose",
            "Uracil",
            "Cytosine",
            "Deoxyribose"
          ],
          "answer": 0,
          "explanation": "Correct answer: Ribose."
        },
        {
          "id": 5,
          "question": "Which sugar occurs in DNA?",
          "options": [
            "Peptide bond",
            "Translation",
            "Uracil",
            "Deoxyribose"
          ],
          "answer": 3,
          "explanation": "Correct answer: Deoxyribose."
        },
        {
          "id": 6,
          "question": "Which process copies DNA into DNA?",
          "options": [
            "Replication",
            "Cytosine",
            "Uracil",
            "Translation"
          ],
          "answer": 0,
          "explanation": "Correct answer: Replication."
        },
        {
          "id": 7,
          "question": "Which process synthesizes RNA from DNA?",
          "options": [
            "Uracil",
            "Cytosine",
            "Transcription",
            "Deoxyribose"
          ],
          "answer": 2,
          "explanation": "Correct answer: Transcription."
        },
        {
          "id": 8,
          "question": "Which process synthesizes a polypeptide from mRNA?",
          "options": [
            "Peptide bond",
            "Translation",
            "Phosphodiester bond",
            "Deoxyribose"
          ],
          "answer": 1,
          "explanation": "Correct answer: Translation."
        },
        {
          "id": 9,
          "question": "Which bond connects amino acids in a protein?",
          "options": [
            "Translation",
            "Ribose",
            "Thymine",
            "Peptide bond"
          ],
          "answer": 3,
          "explanation": "Correct answer: Peptide bond."
        },
        {
          "id": 10,
          "question": "Which bond links nucleotides along a DNA strand?",
          "options": [
            "Replication",
            "Ribose",
            "Translation",
            "Phosphodiester bond"
          ],
          "answer": 3,
          "explanation": "Correct answer: Phosphodiester bond."
        }
      ]
    },
    {
      "id": "bio-3",
      "title": "Model Paper 03",
      "difficulty": "Advanced",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which enzyme unwinds DNA at replication forks?",
          "options": [
            "ATP synthase",
            "Primase",
            "Helicase",
            "Telomerase"
          ],
          "answer": 2,
          "explanation": "Correct answer: Helicase."
        },
        {
          "id": 2,
          "question": "Which enzyme joins Okazaki fragments?",
          "options": [
            "Helicase",
            "DNA polymerase",
            "Topoisomerase",
            "DNA ligase"
          ],
          "answer": 3,
          "explanation": "Correct answer: DNA ligase."
        },
        {
          "id": 3,
          "question": "Which enzyme builds RNA primers during replication?",
          "options": [
            "Topoisomerase",
            "Telomerase",
            "Primase",
            "Helicase"
          ],
          "answer": 2,
          "explanation": "Correct answer: Primase."
        },
        {
          "id": 4,
          "question": "Which enzyme extends telomeres?",
          "options": [
            "DNA ligase",
            "Reverse transcriptase",
            "RNA polymerase",
            "Telomerase"
          ],
          "answer": 3,
          "explanation": "Correct answer: Telomerase."
        },
        {
          "id": 5,
          "question": "Which enzyme synthesizes RNA from a DNA template?",
          "options": [
            "ATP synthase",
            "DNA ligase",
            "RNA polymerase",
            "Telomerase"
          ],
          "answer": 2,
          "explanation": "Correct answer: RNA polymerase."
        },
        {
          "id": 6,
          "question": "Which enzyme adds deoxyribonucleotides to a growing DNA strand?",
          "options": [
            "Helicase",
            "ATP synthase",
            "Reverse transcriptase",
            "DNA polymerase"
          ],
          "answer": 3,
          "explanation": "Correct answer: DNA polymerase."
        },
        {
          "id": 7,
          "question": "Which enzyme relieves torsional strain in DNA?",
          "options": [
            "Primase",
            "Topoisomerase",
            "DNA ligase",
            "Telomerase"
          ],
          "answer": 1,
          "explanation": "Correct answer: Topoisomerase."
        },
        {
          "id": 8,
          "question": "Which enzyme converts RNA into DNA?",
          "options": [
            "Reverse transcriptase",
            "Primase",
            "DNA polymerase",
            "Telomerase"
          ],
          "answer": 0,
          "explanation": "Correct answer: Reverse transcriptase."
        },
        {
          "id": 9,
          "question": "Which enzyme catalyzes ATP formation using a proton gradient?",
          "options": [
            "ATP synthase",
            "Reverse transcriptase",
            "Primase",
            "DNA polymerase"
          ],
          "answer": 0,
          "explanation": "Correct answer: ATP synthase."
        },
        {
          "id": 10,
          "question": "Which enzyme charges a tRNA with its corresponding amino acid?",
          "options": [
            "Helicase",
            "Aminoacyl-tRNA synthetase",
            "RNA polymerase",
            "Reverse transcriptase"
          ],
          "answer": 1,
          "explanation": "Correct answer: Aminoacyl-tRNA synthetase."
        }
      ]
    }
  ],
  "math": [
    {
      "id": "math-1",
      "title": "Model Paper 01",
      "difficulty": "Foundational",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is the derivative of x² with respect to x?",
          "options": [
            "cos x",
            "−sin x",
            "2x",
            "3x²"
          ],
          "answer": 2,
          "explanation": "Correct answer: 2x."
        },
        {
          "id": 2,
          "question": "What is the derivative of x³ with respect to x?",
          "options": [
            "3x²",
            "cos x",
            "2x",
            "−cos x + C"
          ],
          "answer": 0,
          "explanation": "Correct answer: 3x²."
        },
        {
          "id": 3,
          "question": "What is the derivative of sin x?",
          "options": [
            "sin x + C",
            "1/x",
            "x² + C",
            "cos x"
          ],
          "answer": 3,
          "explanation": "Correct answer: cos x."
        },
        {
          "id": 4,
          "question": "What is the derivative of cos x?",
          "options": [
            "x + C",
            "3x²",
            "1/x",
            "−sin x"
          ],
          "answer": 3,
          "explanation": "Correct answer: −sin x."
        },
        {
          "id": 5,
          "question": "What is the derivative of ln x for x > 0?",
          "options": [
            "3x²",
            "x + C",
            "−cos x + C",
            "1/x"
          ],
          "answer": 3,
          "explanation": "Correct answer: 1/x."
        },
        {
          "id": 6,
          "question": "What is the derivative of eˣ?",
          "options": [
            "x + C",
            "3x²",
            "−sin x",
            "eˣ"
          ],
          "answer": 3,
          "explanation": "Correct answer: eˣ."
        },
        {
          "id": 7,
          "question": "What is the integral of 1 with respect to x?",
          "options": [
            "x + C",
            "cos x",
            "−cos x + C",
            "2x"
          ],
          "answer": 0,
          "explanation": "Correct answer: x + C."
        },
        {
          "id": 8,
          "question": "What is the integral of 2x with respect to x?",
          "options": [
            "x + C",
            "2x",
            "−sin x",
            "x² + C"
          ],
          "answer": 3,
          "explanation": "Correct answer: x² + C."
        },
        {
          "id": 9,
          "question": "What is the integral of cos x with respect to x?",
          "options": [
            "sin x + C",
            "−sin x",
            "2x",
            "−cos x + C"
          ],
          "answer": 0,
          "explanation": "Correct answer: sin x + C."
        },
        {
          "id": 10,
          "question": "What is the integral of sin x with respect to x?",
          "options": [
            "2x",
            "−sin x",
            "−cos x + C",
            "eˣ"
          ],
          "answer": 2,
          "explanation": "Correct answer: −cos x + C."
        }
      ]
    },
    {
      "id": "math-2",
      "title": "Model Paper 02",
      "difficulty": "Intermediate",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is the partial derivative of x²y with respect to x?",
          "options": [
            "24",
            "9",
            "2xy",
            "1"
          ],
          "answer": 2,
          "explanation": "Correct answer: 2xy."
        },
        {
          "id": 2,
          "question": "What is the partial derivative of xy² with respect to y?",
          "options": [
            "5",
            "2xy",
            "9",
            "(2x, 2y)"
          ],
          "answer": 1,
          "explanation": "Correct answer: 2xy."
        },
        {
          "id": 3,
          "question": "What is the gradient of x²+y²?",
          "options": [
            "1",
            "(2x, 2y)",
            "9",
            "24"
          ],
          "answer": 1,
          "explanation": "Correct answer: (2x, 2y)."
        },
        {
          "id": 4,
          "question": "What is the gradient of 3x+4y?",
          "options": [
            "1",
            "11",
            "(3, 4)",
            "24"
          ],
          "answer": 2,
          "explanation": "Correct answer: (3, 4)."
        },
        {
          "id": 5,
          "question": "What is the determinant of the identity matrix of order 2?",
          "options": [
            "0",
            "24",
            "1",
            "9"
          ],
          "answer": 2,
          "explanation": "Correct answer: 1."
        },
        {
          "id": 6,
          "question": "What is the determinant of a 2×2 matrix with two identical rows?",
          "options": [
            "1",
            "11",
            "0",
            "5"
          ],
          "answer": 2,
          "explanation": "Correct answer: 0."
        },
        {
          "id": 7,
          "question": "What is the dot product of (1,2) and (3,4)?",
          "options": [
            "11",
            "5",
            "(3, 4)",
            "2xy"
          ],
          "answer": 0,
          "explanation": "Correct answer: 11."
        },
        {
          "id": 8,
          "question": "What is the Euclidean norm of (3,4)?",
          "options": [
            "9",
            "5",
            "0",
            "11"
          ],
          "answer": 1,
          "explanation": "Correct answer: 5."
        },
        {
          "id": 9,
          "question": "What is the trace of diag(2,3,4)?",
          "options": [
            "11",
            "9",
            "24",
            "2xy"
          ],
          "answer": 1,
          "explanation": "Correct answer: 9."
        },
        {
          "id": 10,
          "question": "What is the determinant of diag(2,3,4)?",
          "options": [
            "0",
            "11",
            "24",
            "5"
          ],
          "answer": 2,
          "explanation": "Correct answer: 24."
        }
      ]
    },
    {
      "id": "math-3",
      "title": "Model Paper 03",
      "difficulty": "Advanced",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is the rank of the 3×3 identity matrix?",
          "options": [
            "6",
            "3",
            "0",
            "9"
          ],
          "answer": 1,
          "explanation": "Correct answer: 3."
        },
        {
          "id": 2,
          "question": "What is the nullity of an invertible 3×3 matrix?",
          "options": [
            "9",
            "12",
            "4",
            "0"
          ],
          "answer": 3,
          "explanation": "Correct answer: 0."
        },
        {
          "id": 3,
          "question": "What is the eigenvalue of any nonzero vector under 2I?",
          "options": [
            "0",
            "4",
            "3",
            "2"
          ],
          "answer": 3,
          "explanation": "Correct answer: 2."
        },
        {
          "id": 4,
          "question": "What is the dimension of the space of real 2×2 matrices?",
          "options": [
            "2",
            "12",
            "0",
            "4"
          ],
          "answer": 3,
          "explanation": "Correct answer: 4."
        },
        {
          "id": 5,
          "question": "What is the determinant of a triangular matrix with diagonal (1,2,3)?",
          "options": [
            "2",
            "6",
            "70",
            "0"
          ],
          "answer": 1,
          "explanation": "Correct answer: 6."
        },
        {
          "id": 6,
          "question": "What is the divergence of F=(2x,3y,4z)?",
          "options": [
            "0",
            "9",
            "4",
            "3"
          ],
          "answer": 1,
          "explanation": "Correct answer: 9."
        },
        {
          "id": 7,
          "question": "What is the Laplacian of x²+y²+z²?",
          "options": [
            "2",
            "12",
            "9",
            "6"
          ],
          "answer": 3,
          "explanation": "Correct answer: 6."
        },
        {
          "id": 8,
          "question": "What is the dimension of the null space of a rank-2 matrix with 5 columns?",
          "options": [
            "12",
            "3",
            "4",
            "0"
          ],
          "answer": 1,
          "explanation": "Correct answer: 3."
        },
        {
          "id": 9,
          "question": "What is the eigenvalue sum of diag(1,4,7)?",
          "options": [
            "12",
            "3",
            "0",
            "70"
          ],
          "answer": 0,
          "explanation": "Correct answer: 12."
        },
        {
          "id": 10,
          "question": "What is the determinant of diag(2,5,7)?",
          "options": [
            "12",
            "9",
            "2",
            "70"
          ],
          "answer": 3,
          "explanation": "Correct answer: 70."
        }
      ]
    }
  ],
  "phys": [
    {
      "id": "phys-1",
      "title": "Model Paper 01",
      "difficulty": "Foundational",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What SI unit measures force?",
          "options": [
            "Metre",
            "Kilogram",
            "Pascal",
            "Newton"
          ],
          "answer": 3,
          "explanation": "Correct answer: Newton."
        },
        {
          "id": 2,
          "question": "What SI unit measures energy?",
          "options": [
            "Pascal",
            "Joule",
            "Kilogram",
            "Newton"
          ],
          "answer": 1,
          "explanation": "Correct answer: Joule."
        },
        {
          "id": 3,
          "question": "What SI unit measures power?",
          "options": [
            "Pascal",
            "Kilogram",
            "Watt",
            "Second"
          ],
          "answer": 2,
          "explanation": "Correct answer: Watt."
        },
        {
          "id": 4,
          "question": "What SI unit measures pressure?",
          "options": [
            "Watt",
            "Pascal",
            "Ampere",
            "Second"
          ],
          "answer": 1,
          "explanation": "Correct answer: Pascal."
        },
        {
          "id": 5,
          "question": "What SI unit measures temperature?",
          "options": [
            "Metre",
            "Pascal",
            "Kilogram",
            "Kelvin"
          ],
          "answer": 3,
          "explanation": "Correct answer: Kelvin."
        },
        {
          "id": 6,
          "question": "What SI unit measures frequency?",
          "options": [
            "Kilogram",
            "Joule",
            "Hertz",
            "Metre"
          ],
          "answer": 2,
          "explanation": "Correct answer: Hertz."
        },
        {
          "id": 7,
          "question": "What SI unit measures mass?",
          "options": [
            "Watt",
            "Newton",
            "Kilogram",
            "Ampere"
          ],
          "answer": 2,
          "explanation": "Correct answer: Kilogram."
        },
        {
          "id": 8,
          "question": "What SI unit measures time?",
          "options": [
            "Kelvin",
            "Newton",
            "Kilogram",
            "Second"
          ],
          "answer": 3,
          "explanation": "Correct answer: Second."
        },
        {
          "id": 9,
          "question": "What SI unit measures length?",
          "options": [
            "Newton",
            "Ampere",
            "Metre",
            "Pascal"
          ],
          "answer": 2,
          "explanation": "Correct answer: Metre."
        },
        {
          "id": 10,
          "question": "What SI unit measures electric current?",
          "options": [
            "Newton",
            "Ampere",
            "Watt",
            "Hertz"
          ],
          "answer": 1,
          "explanation": "Correct answer: Ampere."
        }
      ]
    },
    {
      "id": "phys-2",
      "title": "Model Paper 02",
      "difficulty": "Intermediate",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is the momentum of a 2 kg mass moving at 3 m/s?",
          "options": [
            "8 N",
            "12 N·s",
            "6 kg·m/s",
            "20 W"
          ],
          "answer": 2,
          "explanation": "Correct answer: 6 kg·m/s."
        },
        {
          "id": 2,
          "question": "What is the force needed to accelerate 4 kg at 2 m/s²?",
          "options": [
            "8 N",
            "16 J",
            "20 W",
            "15 J"
          ],
          "answer": 0,
          "explanation": "Correct answer: 8 N."
        },
        {
          "id": 3,
          "question": "What is the kinetic energy of 2 kg moving at 4 m/s?",
          "options": [
            "60 J",
            "12 N·s",
            "16 J",
            "0.5 s"
          ],
          "answer": 2,
          "explanation": "Correct answer: 16 J."
        },
        {
          "id": 4,
          "question": "What is the work done by 5 N over 3 m in the force direction?",
          "options": [
            "15 J",
            "4 m/s²",
            "20 Pa",
            "20 W"
          ],
          "answer": 0,
          "explanation": "Correct answer: 15 J."
        },
        {
          "id": 5,
          "question": "What is the power when 100 J is delivered in 5 s?",
          "options": [
            "60 J",
            "8 N",
            "20 Pa",
            "20 W"
          ],
          "answer": 3,
          "explanation": "Correct answer: 20 W."
        },
        {
          "id": 6,
          "question": "What is the acceleration from rest to 12 m/s in 3 s?",
          "options": [
            "20 W",
            "4 m/s²",
            "20 Pa",
            "8 N"
          ],
          "answer": 1,
          "explanation": "Correct answer: 4 m/s²."
        },
        {
          "id": 7,
          "question": "What is the period of a 2 Hz oscillator?",
          "options": [
            "8 N",
            "16 J",
            "0.5 s",
            "12 N·s"
          ],
          "answer": 2,
          "explanation": "Correct answer: 0.5 s."
        },
        {
          "id": 8,
          "question": "What is the pressure from 40 N over 2 m²?",
          "options": [
            "20 Pa",
            "20 W",
            "15 J",
            "6 kg·m/s"
          ],
          "answer": 0,
          "explanation": "Correct answer: 20 Pa."
        },
        {
          "id": 9,
          "question": "What is the gravitational potential energy of 2 kg raised 3 m at g=10 m/s²?",
          "options": [
            "20 Pa",
            "60 J",
            "15 J",
            "16 J"
          ],
          "answer": 1,
          "explanation": "Correct answer: 60 J."
        },
        {
          "id": 10,
          "question": "What is the impulse of 4 N acting for 3 s?",
          "options": [
            "20 Pa",
            "0.5 s",
            "8 N",
            "12 N·s"
          ],
          "answer": 3,
          "explanation": "Correct answer: 12 N·s."
        }
      ]
    },
    {
      "id": "phys-3",
      "title": "Model Paper 03",
      "difficulty": "Advanced",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which law states that entropy of an isolated system cannot decrease?",
          "options": [
            "Enthalpy",
            "Second law of thermodynamics",
            "Isothermal",
            "Isochoric"
          ],
          "answer": 1,
          "explanation": "Correct answer: Second law of thermodynamics."
        },
        {
          "id": 2,
          "question": "Which law expresses conservation of energy in thermodynamics?",
          "options": [
            "First law of thermodynamics",
            "Isochoric",
            "Adiabatic",
            "Entropy change"
          ],
          "answer": 0,
          "explanation": "Correct answer: First law of thermodynamics."
        },
        {
          "id": 3,
          "question": "Which law establishes thermal equilibrium as transitive?",
          "options": [
            "First law of thermodynamics",
            "Zeroth law of thermodynamics",
            "Isothermal",
            "Adiabatic"
          ],
          "answer": 1,
          "explanation": "Correct answer: Zeroth law of thermodynamics."
        },
        {
          "id": 4,
          "question": "Which process holds temperature constant?",
          "options": [
            "Adiabatic",
            "Isobaric",
            "Enthalpy",
            "Isothermal"
          ],
          "answer": 3,
          "explanation": "Correct answer: Isothermal."
        },
        {
          "id": 5,
          "question": "Which process holds pressure constant?",
          "options": [
            "Gibbs free energy",
            "Second law of thermodynamics",
            "Entropy change",
            "Isobaric"
          ],
          "answer": 3,
          "explanation": "Correct answer: Isobaric."
        },
        {
          "id": 6,
          "question": "Which process holds volume constant?",
          "options": [
            "Zeroth law of thermodynamics",
            "Isobaric",
            "First law of thermodynamics",
            "Isochoric"
          ],
          "answer": 3,
          "explanation": "Correct answer: Isochoric."
        },
        {
          "id": 7,
          "question": "Which process involves no heat transfer?",
          "options": [
            "Enthalpy",
            "Isobaric",
            "Adiabatic",
            "Entropy change"
          ],
          "answer": 2,
          "explanation": "Correct answer: Adiabatic."
        },
        {
          "id": 8,
          "question": "Which quantity equals heat transferred reversibly divided by absolute temperature for an infinitesimal step?",
          "options": [
            "Isothermal",
            "Second law of thermodynamics",
            "Entropy change",
            "Gibbs free energy"
          ],
          "answer": 2,
          "explanation": "Correct answer: Entropy change."
        },
        {
          "id": 9,
          "question": "Which state function equals U+pV?",
          "options": [
            "Enthalpy",
            "Entropy change",
            "First law of thermodynamics",
            "Gibbs free energy"
          ],
          "answer": 0,
          "explanation": "Correct answer: Enthalpy."
        },
        {
          "id": 10,
          "question": "Which state function equals H−TS?",
          "options": [
            "Isothermal",
            "Isobaric",
            "Gibbs free energy",
            "Second law of thermodynamics"
          ],
          "answer": 2,
          "explanation": "Correct answer: Gibbs free energy."
        }
      ]
    }
  ],
  "chem": [
    {
      "id": "chem-1",
      "title": "Model Paper 01",
      "difficulty": "Foundational",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which functional group identifies alcohols?",
          "options": [
            "Internal carbonyl group",
            "Hydroxyl group",
            "Terminal carbonyl group",
            "–COO– linkage"
          ],
          "answer": 1,
          "explanation": "Correct answer: Hydroxyl group."
        },
        {
          "id": 2,
          "question": "Which functional group identifies aldehydes?",
          "options": [
            "C–O–C linkage",
            "Cyano group",
            "Sulfhydryl group",
            "Terminal carbonyl group"
          ],
          "answer": 3,
          "explanation": "Correct answer: Terminal carbonyl group."
        },
        {
          "id": 3,
          "question": "Which functional group identifies ketones?",
          "options": [
            "Cyano group",
            "Carbon-carbon triple bond",
            "Hydroxyl group",
            "Internal carbonyl group"
          ],
          "answer": 3,
          "explanation": "Correct answer: Internal carbonyl group."
        },
        {
          "id": 4,
          "question": "Which functional group identifies carboxylic acids?",
          "options": [
            "Sulfhydryl group",
            "Carboxyl group",
            "C–O–C linkage",
            "Cyano group"
          ],
          "answer": 1,
          "explanation": "Correct answer: Carboxyl group."
        },
        {
          "id": 5,
          "question": "Which functional group identifies nitriles?",
          "options": [
            "Terminal carbonyl group",
            "Sulfhydryl group",
            "Carboxyl group",
            "Cyano group"
          ],
          "answer": 3,
          "explanation": "Correct answer: Cyano group."
        },
        {
          "id": 6,
          "question": "Which functional group identifies thiols?",
          "options": [
            "Sulfhydryl group",
            "Carboxyl group",
            "Cyano group",
            "–COO– linkage"
          ],
          "answer": 0,
          "explanation": "Correct answer: Sulfhydryl group."
        },
        {
          "id": 7,
          "question": "Which bond characterizes alkenes?",
          "options": [
            "Carboxyl group",
            "Carbon-carbon double bond",
            "Hydroxyl group",
            "Cyano group"
          ],
          "answer": 1,
          "explanation": "Correct answer: Carbon-carbon double bond."
        },
        {
          "id": 8,
          "question": "Which bond characterizes alkynes?",
          "options": [
            "Hydroxyl group",
            "Carbon-carbon triple bond",
            "Terminal carbonyl group",
            "Carboxyl group"
          ],
          "answer": 1,
          "explanation": "Correct answer: Carbon-carbon triple bond."
        },
        {
          "id": 9,
          "question": "Which functional group identifies ethers?",
          "options": [
            "Carboxyl group",
            "–COO– linkage",
            "Carbon-carbon double bond",
            "C–O–C linkage"
          ],
          "answer": 3,
          "explanation": "Correct answer: C–O–C linkage."
        },
        {
          "id": 10,
          "question": "Which functional group identifies esters?",
          "options": [
            "Terminal carbonyl group",
            "Carbon-carbon double bond",
            "–COO– linkage",
            "Sulfhydryl group"
          ],
          "answer": 2,
          "explanation": "Correct answer: –COO– linkage."
        }
      ]
    },
    {
      "id": "chem-2",
      "title": "Model Paper 02",
      "difficulty": "Intermediate",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is the hybridization of carbon in methane?",
          "options": [
            "sp",
            "120°",
            "Ethanoic acid",
            "sp³"
          ],
          "answer": 3,
          "explanation": "Correct answer: sp³."
        },
        {
          "id": 2,
          "question": "What is the hybridization of each double-bonded carbon in ethene?",
          "options": [
            "Ethanoic acid",
            "sp²",
            "Ethane",
            "Ethanal"
          ],
          "answer": 1,
          "explanation": "Correct answer: sp²."
        },
        {
          "id": 3,
          "question": "What is the hybridization of each carbon in ethyne?",
          "options": [
            "sp²",
            "180°",
            "120°",
            "sp"
          ],
          "answer": 3,
          "explanation": "Correct answer: sp."
        },
        {
          "id": 4,
          "question": "What is the approximate bond angle in methane?",
          "options": [
            "109.5°",
            "sp²",
            "Ethane",
            "Ethanol"
          ],
          "answer": 0,
          "explanation": "Correct answer: 109.5°."
        },
        {
          "id": 5,
          "question": "What is the approximate bond angle around a carbon in ethene?",
          "options": [
            "sp³",
            "Ethanal",
            "109.5°",
            "120°"
          ],
          "answer": 3,
          "explanation": "Correct answer: 120°."
        },
        {
          "id": 6,
          "question": "What is the bond angle in ethyne?",
          "options": [
            "sp",
            "180°",
            "sp³",
            "sp²"
          ],
          "answer": 1,
          "explanation": "Correct answer: 180°."
        },
        {
          "id": 7,
          "question": "What product results from complete hydrogenation of ethene?",
          "options": [
            "120°",
            "Ethane",
            "180°",
            "Ethanal"
          ],
          "answer": 1,
          "explanation": "Correct answer: Ethane."
        },
        {
          "id": 8,
          "question": "What product results from hydration of ethene?",
          "options": [
            "180°",
            "Ethanoic acid",
            "120°",
            "Ethanol"
          ],
          "answer": 3,
          "explanation": "Correct answer: Ethanol."
        },
        {
          "id": 9,
          "question": "What product results from controlled oxidation of ethanol to an aldehyde?",
          "options": [
            "Ethanoic acid",
            "Ethanol",
            "120°",
            "Ethanal"
          ],
          "answer": 3,
          "explanation": "Correct answer: Ethanal."
        },
        {
          "id": 10,
          "question": "What product results from complete oxidation of ethanol to a carboxylic acid?",
          "options": [
            "Ethanoic acid",
            "Ethanal",
            "sp",
            "109.5°"
          ],
          "answer": 0,
          "explanation": "Correct answer: Ethanoic acid."
        }
      ]
    },
    {
      "id": "chem-3",
      "title": "Model Paper 03",
      "difficulty": "Advanced",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which substitution mechanism proceeds through a carbocation intermediate?",
          "options": [
            "E1",
            "SN2",
            "SN1",
            "Diels–Alder reaction"
          ],
          "answer": 2,
          "explanation": "Correct answer: SN1."
        },
        {
          "id": 2,
          "question": "Which substitution mechanism involves concerted backside attack?",
          "options": [
            "SN2",
            "E2",
            "Aldol addition",
            "Wittig reaction"
          ],
          "answer": 0,
          "explanation": "Correct answer: SN2."
        },
        {
          "id": 3,
          "question": "Which elimination mechanism proceeds through a carbocation intermediate?",
          "options": [
            "Cannizzaro reaction",
            "E1",
            "Ozonolysis",
            "SN1"
          ],
          "answer": 1,
          "explanation": "Correct answer: E1."
        },
        {
          "id": 4,
          "question": "Which elimination mechanism involves concerted proton abstraction and leaving-group loss?",
          "options": [
            "SN1",
            "Cannizzaro reaction",
            "Aldol addition",
            "E2"
          ],
          "answer": 3,
          "explanation": "Correct answer: E2."
        },
        {
          "id": 5,
          "question": "Which reaction joins an alcohol and carboxylic acid under acid catalysis?",
          "options": [
            "Wittig reaction",
            "Diels–Alder reaction",
            "Fischer esterification",
            "Aldol addition"
          ],
          "answer": 2,
          "explanation": "Correct answer: Fischer esterification."
        },
        {
          "id": 6,
          "question": "Which reaction cleaves an alkene double bond using ozone?",
          "options": [
            "Wittig reaction",
            "E1",
            "Diels–Alder reaction",
            "Ozonolysis"
          ],
          "answer": 3,
          "explanation": "Correct answer: Ozonolysis."
        },
        {
          "id": 7,
          "question": "Which reaction combines a conjugated diene and dienophile?",
          "options": [
            "E2",
            "Diels–Alder reaction",
            "SN1",
            "E1"
          ],
          "answer": 1,
          "explanation": "Correct answer: Diels–Alder reaction."
        },
        {
          "id": 8,
          "question": "Which reaction converts an aldehyde without alpha hydrogens into alcohol and carboxylate in strong base?",
          "options": [
            "Wittig reaction",
            "Diels–Alder reaction",
            "Cannizzaro reaction",
            "E1"
          ],
          "answer": 2,
          "explanation": "Correct answer: Cannizzaro reaction."
        },
        {
          "id": 9,
          "question": "Which reaction forms a beta-hydroxy carbonyl via an enolate addition?",
          "options": [
            "SN1",
            "Aldol addition",
            "Cannizzaro reaction",
            "SN2"
          ],
          "answer": 1,
          "explanation": "Correct answer: Aldol addition."
        },
        {
          "id": 10,
          "question": "Which reaction uses a phosphonium ylide to turn a carbonyl into an alkene?",
          "options": [
            "Cannizzaro reaction",
            "Wittig reaction",
            "Fischer esterification",
            "SN2"
          ],
          "answer": 1,
          "explanation": "Correct answer: Wittig reaction."
        }
      ]
    }
  ],
  "eng": [
    {
      "id": "eng-1",
      "title": "Model Paper 01",
      "difficulty": "Foundational",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which component compares reference and measured output?",
          "options": [
            "Actuator",
            "Comparator",
            "Sensor",
            "Derivative controller"
          ],
          "answer": 1,
          "explanation": "Correct answer: Comparator."
        },
        {
          "id": 2,
          "question": "Which component measures a physical output?",
          "options": [
            "Proportional controller",
            "Sensor",
            "Open-loop system",
            "Comparator"
          ],
          "answer": 1,
          "explanation": "Correct answer: Sensor."
        },
        {
          "id": 3,
          "question": "Which component converts a control signal to physical action?",
          "options": [
            "Derivative controller",
            "Step input",
            "Sensor",
            "Actuator"
          ],
          "answer": 3,
          "explanation": "Correct answer: Actuator."
        },
        {
          "id": 4,
          "question": "Which system operates without output feedback?",
          "options": [
            "PID controller",
            "Comparator",
            "Actuator",
            "Open-loop system"
          ],
          "answer": 3,
          "explanation": "Correct answer: Open-loop system."
        },
        {
          "id": 5,
          "question": "Which system uses output feedback?",
          "options": [
            "Proportional controller",
            "Sensor",
            "Closed-loop system",
            "PID controller"
          ],
          "answer": 2,
          "explanation": "Correct answer: Closed-loop system."
        },
        {
          "id": 6,
          "question": "Which controller produces output proportional to error?",
          "options": [
            "PID controller",
            "Sensor",
            "Comparator",
            "Proportional controller"
          ],
          "answer": 3,
          "explanation": "Correct answer: Proportional controller."
        },
        {
          "id": 7,
          "question": "Which controller integrates error over time?",
          "options": [
            "Proportional controller",
            "Sensor",
            "Closed-loop system",
            "Integral controller"
          ],
          "answer": 3,
          "explanation": "Correct answer: Integral controller."
        },
        {
          "id": 8,
          "question": "Which controller reacts to the rate of change of error?",
          "options": [
            "Integral controller",
            "Derivative controller",
            "Closed-loop system",
            "Step input"
          ],
          "answer": 1,
          "explanation": "Correct answer: Derivative controller."
        },
        {
          "id": 9,
          "question": "Which controller combines proportional, integral and derivative terms?",
          "options": [
            "PID controller",
            "Comparator",
            "Integral controller",
            "Step input"
          ],
          "answer": 0,
          "explanation": "Correct answer: PID controller."
        },
        {
          "id": 10,
          "question": "Which input represents a sudden constant change from zero?",
          "options": [
            "Step input",
            "Open-loop system",
            "Integral controller",
            "Actuator"
          ],
          "answer": 0,
          "explanation": "Correct answer: Step input."
        }
      ]
    },
    {
      "id": "eng-2",
      "title": "Model Paper 02",
      "difficulty": "Intermediate",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "What is the Laplace transform of a unit step?",
          "options": [
            "Third order",
            "4 s",
            "1",
            "1/s"
          ],
          "answer": 3,
          "explanation": "Correct answer: 1/s."
        },
        {
          "id": 2,
          "question": "What is the Laplace transform of a unit impulse?",
          "options": [
            "1",
            "1/s",
            "−5",
            "Second order"
          ],
          "answer": 0,
          "explanation": "Correct answer: 1."
        },
        {
          "id": 3,
          "question": "What is the Laplace transform of t for t≥0?",
          "options": [
            "4 s",
            "1/s",
            "Second order",
            "1/s²"
          ],
          "answer": 3,
          "explanation": "Correct answer: 1/s²."
        },
        {
          "id": 4,
          "question": "What is the Laplace transform of e^(−2t) for t≥0?",
          "options": [
            "1/s²",
            "−5",
            "1/(s+2)",
            "1/s"
          ],
          "answer": 2,
          "explanation": "Correct answer: 1/(s+2)."
        },
        {
          "id": 5,
          "question": "What is the DC gain of G(s)=6/(s+3)?",
          "options": [
            "Second order",
            "4 s",
            "1/s²",
            "2"
          ],
          "answer": 3,
          "explanation": "Correct answer: 2."
        },
        {
          "id": 6,
          "question": "What is the time constant of G(s)=1/(4s+1)?",
          "options": [
            "1/s",
            "1",
            "4 s",
            "2"
          ],
          "answer": 2,
          "explanation": "Correct answer: 4 s."
        },
        {
          "id": 7,
          "question": "What is the pole of G(s)=1/(s+5)?",
          "options": [
            "Second order",
            "−2",
            "4 s",
            "−5"
          ],
          "answer": 3,
          "explanation": "Correct answer: −5."
        },
        {
          "id": 8,
          "question": "What is the zero of G(s)=(s+2)/(s+5)?",
          "options": [
            "1/(s+2)",
            "−5",
            "1/s",
            "−2"
          ],
          "answer": 3,
          "explanation": "Correct answer: −2."
        },
        {
          "id": 9,
          "question": "What is the order of G(s)=1/(s²+3s+2)?",
          "options": [
            "1/(s+2)",
            "1/s²",
            "1/s",
            "Second order"
          ],
          "answer": 3,
          "explanation": "Correct answer: Second order."
        },
        {
          "id": 10,
          "question": "What is the order of G(s)=1/(s³+2s²+s+1)?",
          "options": [
            "1/s²",
            "1/s",
            "1/(s+2)",
            "Third order"
          ],
          "answer": 3,
          "explanation": "Correct answer: Third order."
        }
      ]
    },
    {
      "id": "eng-3",
      "title": "Model Paper 03",
      "difficulty": "Advanced",
      "minutes": 15,
      "questions": [
        {
          "id": 1,
          "question": "Which criterion checks stability using a polynomial coefficient table?",
          "options": [
            "Observability",
            "Routh–Hurwitz criterion",
            "Root locus",
            "Bode plot"
          ],
          "answer": 1,
          "explanation": "Correct answer: Routh–Hurwitz criterion."
        },
        {
          "id": 2,
          "question": "Which plot displays magnitude and phase against frequency?",
          "options": [
            "Nyquist criterion",
            "Root locus",
            "Controllability",
            "Bode plot"
          ],
          "answer": 3,
          "explanation": "Correct answer: Bode plot."
        },
        {
          "id": 3,
          "question": "Which plot traces closed-loop poles as gain changes?",
          "options": [
            "Root locus",
            "Observability",
            "Rise time",
            "Steady-state error"
          ],
          "answer": 0,
          "explanation": "Correct answer: Root locus."
        },
        {
          "id": 4,
          "question": "Which criterion uses encirclements of −1 in the complex plane?",
          "options": [
            "Controllability",
            "Settling time",
            "Nyquist criterion",
            "Root locus"
          ],
          "answer": 2,
          "explanation": "Correct answer: Nyquist criterion."
        },
        {
          "id": 5,
          "question": "Which property means all states can be reconstructed from output?",
          "options": [
            "Settling time",
            "Observability",
            "Root locus",
            "Steady-state error"
          ],
          "answer": 1,
          "explanation": "Correct answer: Observability."
        },
        {
          "id": 6,
          "question": "Which property means all states can be reached by suitable inputs?",
          "options": [
            "Nyquist criterion",
            "Bode plot",
            "Controllability",
            "Overshoot"
          ],
          "answer": 2,
          "explanation": "Correct answer: Controllability."
        },
        {
          "id": 7,
          "question": "What describes the offset between reference and output as time tends to infinity?",
          "options": [
            "Settling time",
            "Controllability",
            "Steady-state error",
            "Routh–Hurwitz criterion"
          ],
          "answer": 2,
          "explanation": "Correct answer: Steady-state error."
        },
        {
          "id": 8,
          "question": "What describes the maximum peak above final response value?",
          "options": [
            "Observability",
            "Bode plot",
            "Overshoot",
            "Controllability"
          ],
          "answer": 2,
          "explanation": "Correct answer: Overshoot."
        },
        {
          "id": 9,
          "question": "What describes the time to enter and remain within a tolerance band?",
          "options": [
            "Nyquist criterion",
            "Overshoot",
            "Bode plot",
            "Settling time"
          ],
          "answer": 3,
          "explanation": "Correct answer: Settling time."
        },
        {
          "id": 10,
          "question": "What describes the time to move between specified low and high response thresholds?",
          "options": [
            "Routh–Hurwitz criterion",
            "Rise time",
            "Controllability",
            "Nyquist criterion"
          ],
          "answer": 1,
          "explanation": "Correct answer: Rise time."
        }
      ]
    }
  ]
}
