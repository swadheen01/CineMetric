# Data audit checklist

Ratings in `js/movies.js` were compiled for the 2026-12 snapshot. **Check each value against the live
platforms before you submit or demo the project.** IMDb averages drift over time, and regional films often gain or lose
critic scores.

How to check one film:
1. Look it up on IMDb (user rating), Rotten Tomatoes (Tomatometer) and Metacritic (Metascore).
2. Fix any wrong value in `js/movies.js`. If a platform has **no** score, use `null`. Never guess a number.
3. Tick the box. When you're done, update `DATA_AS_OF` and run `npm test` (the schema and coverage checks must still pass).

⚠️ = check these first: they have small review counts, regional releases, or values near a rounding boundary.

| ✓ | Film | Language | IMDb | RT | MC | Runtime |
|---|------|----------|------|----|----|---------|
| [ ] | Inception (2010) | English | 8.8 | 87% | 74 | 148 |
| [ ] | The Dark Knight (2008) | English | 9 | 94% | 84 | 152 |
| [ ] | Interstellar (2014) | English | 8.7 | 73% | 74 | 169 |
| [ ] | The Shawshank Redemption (1994) | English | 9.3 | 89% | 82 | 142 |
| [ ] | Pulp Fiction (1994) | English | 8.9 | 92% | 95 | 154 |
| [ ] | ⚠️ Fight Club (1999) | English | 8.8 | 79% | 67 | 139 |
| [ ] | Gone Girl (2014) | English | 8.1 | 87% | 79 | 149 |
| [ ] | Get Out (2017) | English | 7.8 | 98% | 85 | 104 |
| [ ] | Hereditary (2018) | English | 7.3 | 90% | 87 | 127 |
| [ ] | The Conjuring (2013) | English | 7.5 | 86% | 68 | 112 |
| [ ] | A Quiet Place (2018) | English | 7.5 | 96% | 82 | 90 |
| [ ] | Mad Max: Fury Road (2015) | English | 8.1 | 97% | 90 | 120 |
| [ ] | ⚠️ La La Land (2016) | English | 8 | 91% | 93 | 128 |
| [ ] | Before Sunrise (1995) | English | 8.1 | 100% | 77 | 101 |
| [ ] | The Grand Budapest Hotel (2014) | English | 8.1 | 92% | 88 | 99 |
| [ ] | Knives Out (2019) | English | 7.9 | 97% | 82 | 130 |
| [ ] | Arrival (2016) | English | 7.9 | 94% | 81 | 116 |
| [ ] | The Matrix (1999) | English | 8.7 | 83% | 73 | 136 |
| [ ] | Venom (2018) | English | 6.6 | 30% | 35 | 112 |
| [ ] | Bohemian Rhapsody (2018) | English | 7.9 | 60% | 49 | 134 |
| [ ] | The Notebook (2004) | English | 7.8 | 53% | 53 | 123 |
| [ ] | Eternal Sunshine of the Spotless Mind (2004) | English | 8.3 | 92% | 89 | 108 |
| [ ] | Whiplash (2014) | English | 8.5 | 94% | 89 | 106 |
| [ ] | ⚠️ The Shining (1980) | English | 8.4 | 83% | 68 | 146 |
| [ ] | Everything Everywhere All at Once (2022) | English | 7.8 | 93% | 81 | 139 |
| [ ] | Toy Story (1995) | English | 8.3 | 100% | 96 | 81 |
| [ ] | Shaun of the Dead (2004) | English | 7.9 | 92% | 76 | 99 |
| [ ] | ⚠️ The Babadook (2014) | English | 6.8 | 98% | 86 | 94 |
| [ ] | ⚠️ Moon (2009) | English | 7.8 | 90% | 67 | 97 |
| [ ] | Parasite (2019) | Korean | 8.5 | 99% | 96 | 132 |
| [ ] | ⚠️ Oldboy (2003) | Korean | 8.3 | 82% | 77 | 120 |
| [ ] | Train to Busan (2016) | Korean | 7.6 | 94% | 72 | 118 |
| [ ] | Memories of Murder (2003) | Korean | 8.1 | 95% | 82 | 132 |
| [ ] | ⚠️ The Handmaiden (2016) | Korean | 8.1 | 96% | 84 | 145 |
| [ ] | Burning (2018) | Korean | 7.5 | 95% | 90 | 148 |
| [ ] | Decision to Leave (2022) | Korean | 7.3 | 94% | 85 | 139 |
| [ ] | Spirited Away (2001) | Japanese | 8.6 | 96% | 96 | 125 |
| [ ] | Seven Samurai (1954) | Japanese | 8.6 | 100% | 98 | 207 |
| [ ] | ⚠️ Your Name (2016) | Japanese | 8.4 | 98% | 79 | 106 |
| [ ] | ⚠️ Ringu (1998) | Japanese | 7.2 | 97% | — | 96 |
| [ ] | Shoplifters (2018) | Japanese | 7.9 | 99% | 93 | 121 |
| [ ] | Drive My Car (2021) | Japanese | 7.5 | 97% | 91 | 179 |
| [ ] | Godzilla Minus One (2023) | Japanese | 7.7 | 98% | 81 | 124 |
| [ ] | ⚠️ 3 Idiots (2009) | Hindi | 8.4 | 100% | 67 | 170 |
| [ ] | ⚠️ Dangal (2016) | Hindi | 8.3 | 88% | — | 161 |
| [ ] | ⚠️ Andhadhun (2018) | Hindi | 8.2 | 100% | — | 139 |
| [ ] | ⚠️ Lagaan (2001) | Hindi | 8.1 | 95% | 84 | 224 |
| [ ] | ⚠️ Drishyam (2015) | Hindi | 8.2 | — | — | 163 |
| [ ] | ⚠️ Kahaani (2012) | Hindi | 8.1 | — | — | 122 |
| [ ] | ⚠️ Dilwale Dulhania Le Jayenge (1995) | Hindi | 8 | — | — | 189 |
| [ ] | ⚠️ Pather Panchali (1955) | Bengali | 8.2 | 96% | — | 125 |
| [ ] | ⚠️ Charulata (1964) | Bengali | 8.1 | 96% | — | 117 |
| [ ] | ⚠️ Nayak (1966) | Bengali | 8.3 | — | — | 117 |
| [ ] | ⚠️ Sonar Kella (1974) | Bengali | 8.5 | — | — | 120 |
| [ ] | ⚠️ Meghe Dhaka Tara (1960) | Bengali | 8.1 | — | — | 126 |
| [ ] | ⚠️ Aynabaji (2016) | Bengali | 8.6 | — | — | 147 |
| [ ] | ⚠️ Bhooter Bhabishyat (2012) | Bengali | 8.1 | — | — | 125 |
| [ ] | Pan's Labyrinth (2006) | Spanish | 8.2 | 95% | 98 | 118 |
| [ ] | The Secret in Their Eyes (2009) | Spanish | 8.2 | 92% | 80 | 129 |
| [ ] | Wild Tales (2014) | Spanish | 8.1 | 95% | 77 | 122 |
| [ ] | Roma (2018) | Spanish | 7.7 | 96% | 96 | 135 |
| [ ] | The Orphanage (2007) | Spanish | 7.4 | 87% | 74 | 105 |
| [ ] | Y Tu Mamá También (2001) | Spanish | 7.6 | 92% | 88 | 106 |
| [ ] | ⚠️ The Invisible Guest (2016) | Spanish | 8 | — | — | 106 |
| [ ] | ⚠️ The Platform (2019) | Spanish | 7 | 79% | 73 | 94 |
| [ ] | ⚠️ [REC] (2007) | Spanish | 7.4 | 90% | — | 78 |

_Regenerate with `node tools/audit-sheet.mjs`._
