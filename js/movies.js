/**
 * CineMetric curated catalog.
 *
 * Rating scales (raw, exactly as published by each platform):
 *   imdb            0–10   (user average)
 *   rottenTomatoes  0–100  (Tomatometer %, critics)
 *   metacritic      0–100  (Metascore, critics)
 *
 * `null` means the platform has no published score for the film. This is common
 * for Bengali and Hindi releases. The TrueScore engine redistributes the weight
 * across the sources that are available instead of inventing a value.
 *
 * Every value must be checked by hand before submission: see docs/DATA_AUDIT.md.
 */

export const DATA_AS_OF = "2026-12";

/** @typedef {{imdb: number|null, rottenTomatoes: number|null, metacritic: number|null}} Ratings */
/**
 * @typedef {Object} Movie
 * @property {string} id            stable slug, safe for URLs and filenames
 * @property {string} title
 * @property {string|null} originalTitle
 * @property {number} year
 * @property {string[]} genres
 * @property {string} language
 * @property {number} runtime       minutes
 * @property {string} director
 * @property {string[]} cast
 * @property {Ratings} ratings
 * @property {string} synopsis
 */

/** @type {Movie[]} */
export const MOVIES = [
  // ───────────────────────────── English ─────────────────────────────
  {
    id: "inception-2010", title: "Inception", originalTitle: null, year: 2010,
    genres: ["Sci-Fi", "Thriller", "Action"], language: "English", runtime: 148,
    director: "Christopher Nolan", cast: ["Leonardo DiCaprio", "Joseph Gordon-Levitt", "Elliot Page"],
    ratings: { imdb: 8.8, rottenTomatoes: 87, metacritic: 74 },
    synopsis: "A thief who steals corporate secrets through dream-sharing technology is given the inverse task: planting an idea in the mind of a C.E.O., several dream-layers deep."
  },
  {
    id: "the-dark-knight-2008", title: "The Dark Knight", originalTitle: null, year: 2008,
    genres: ["Action", "Drama", "Thriller"], language: "English", runtime: 152,
    director: "Christopher Nolan", cast: ["Christian Bale", "Heath Ledger", "Aaron Eckhart"],
    ratings: { imdb: 9.0, rottenTomatoes: 94, metacritic: 84 },
    synopsis: "Batman, Commissioner Gordon and D.A. Harvey Dent close in on Gotham's mob — until a chaos-loving criminal called the Joker forces each of them to choose what they are willing to lose."
  },
  {
    id: "interstellar-2014", title: "Interstellar", originalTitle: null, year: 2014,
    genres: ["Sci-Fi", "Drama"], language: "English", runtime: 169,
    director: "Christopher Nolan", cast: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain"],
    ratings: { imdb: 8.7, rottenTomatoes: 73, metacritic: 74 },
    synopsis: "With Earth's crops failing, a former pilot leads a mission through a wormhole in search of a habitable planet, while time stretches cruelly between him and the daughter he left behind."
  },
  {
    id: "the-shawshank-redemption-1994", title: "The Shawshank Redemption", originalTitle: null, year: 1994,
    genres: ["Drama"], language: "English", runtime: 142,
    director: "Frank Darabont", cast: ["Tim Robbins", "Morgan Freeman", "Bob Gunton"],
    ratings: { imdb: 9.3, rottenTomatoes: 89, metacritic: 82 },
    synopsis: "Wrongly convicted banker Andy Dufresne spends two decades in Shawshank prison, forging an unlikely friendship and quietly holding on to hope."
  },
  {
    id: "pulp-fiction-1994", title: "Pulp Fiction", originalTitle: null, year: 1994,
    genres: ["Thriller", "Drama", "Comedy"], language: "English", runtime: 154,
    director: "Quentin Tarantino", cast: ["John Travolta", "Uma Thurman", "Samuel L. Jackson"],
    ratings: { imdb: 8.9, rottenTomatoes: 92, metacritic: 95 },
    synopsis: "Two hitmen, a boxer, a gangster's wife and a pair of diner robbers collide across interlocking, out-of-order tales of Los Angeles crime."
  },
  {
    id: "fight-club-1999", title: "Fight Club", originalTitle: null, year: 1999,
    genres: ["Drama", "Thriller"], language: "English", runtime: 139,
    director: "David Fincher", cast: ["Brad Pitt", "Edward Norton", "Helena Bonham Carter"],
    ratings: { imdb: 8.8, rottenTomatoes: 79, metacritic: 67 },
    synopsis: "An insomniac office worker and a reckless soap salesman start an underground fight club that spirals into something far more dangerous."
  },
  {
    id: "gone-girl-2014", title: "Gone Girl", originalTitle: null, year: 2014,
    genres: ["Thriller", "Mystery", "Drama"], language: "English", runtime: 149,
    director: "David Fincher", cast: ["Ben Affleck", "Rosamund Pike", "Neil Patrick Harris"],
    ratings: { imdb: 8.1, rottenTomatoes: 87, metacritic: 79 },
    synopsis: "On their fifth anniversary, Nick Dunne's wife Amy vanishes — and as the media circus grows, so does the suspicion that Nick is not telling the whole story."
  },
  {
    id: "get-out-2017", title: "Get Out", originalTitle: null, year: 2017,
    genres: ["Horror", "Mystery", "Thriller"], language: "English", runtime: 104,
    director: "Jordan Peele", cast: ["Daniel Kaluuya", "Allison Williams", "Catherine Keener"],
    ratings: { imdb: 7.8, rottenTomatoes: 98, metacritic: 85 },
    synopsis: "A young Black man's weekend visit to his white girlfriend's family estate turns from awkward to sinister as he uncovers what lies beneath their hospitality."
  },
  {
    id: "hereditary-2018", title: "Hereditary", originalTitle: null, year: 2018,
    genres: ["Horror", "Mystery", "Drama"], language: "English", runtime: 127,
    director: "Ari Aster", cast: ["Toni Collette", "Alex Wolff", "Milly Shapiro"],
    ratings: { imdb: 7.3, rottenTomatoes: 90, metacritic: 87 },
    synopsis: "After the family matriarch dies, the Grahams begin to unravel cryptic and terrifying secrets about their ancestry."
  },
  {
    id: "the-conjuring-2013", title: "The Conjuring", originalTitle: null, year: 2013,
    genres: ["Horror", "Mystery", "Thriller"], language: "English", runtime: 112,
    director: "James Wan", cast: ["Vera Farmiga", "Patrick Wilson", "Lili Taylor"],
    ratings: { imdb: 7.5, rottenTomatoes: 86, metacritic: 68 },
    synopsis: "Paranormal investigators Ed and Lorraine Warren help a family terrorised by a dark presence in their secluded Rhode Island farmhouse."
  },
  {
    id: "a-quiet-place-2018", title: "A Quiet Place", originalTitle: null, year: 2018,
    genres: ["Horror", "Sci-Fi", "Drama"], language: "English", runtime: 90,
    director: "John Krasinski", cast: ["Emily Blunt", "John Krasinski", "Millicent Simmonds"],
    ratings: { imdb: 7.5, rottenTomatoes: 96, metacritic: 82 },
    synopsis: "A family survives in near-total silence in a world overrun by creatures that hunt by sound."
  },
  {
    id: "mad-max-fury-road-2015", title: "Mad Max: Fury Road", originalTitle: null, year: 2015,
    genres: ["Action", "Sci-Fi"], language: "English", runtime: 120,
    director: "George Miller", cast: ["Tom Hardy", "Charlize Theron", "Nicholas Hoult"],
    ratings: { imdb: 8.1, rottenTomatoes: 97, metacritic: 90 },
    synopsis: "In a desert wasteland, Imperator Furiosa flees a tyrant with his captive wives, and a haunted drifter named Max is dragged along for the ride."
  },
  {
    id: "la-la-land-2016", title: "La La Land", originalTitle: null, year: 2016,
    genres: ["Romance", "Drama", "Comedy"], language: "English", runtime: 128,
    director: "Damien Chazelle", cast: ["Ryan Gosling", "Emma Stone", "John Legend"],
    ratings: { imdb: 8.0, rottenTomatoes: 91, metacritic: 93 },
    synopsis: "A jazz pianist and an aspiring actress fall in love in Los Angeles, while their ambitions pull them in different directions."
  },
  {
    id: "before-sunrise-1995", title: "Before Sunrise", originalTitle: null, year: 1995,
    genres: ["Romance", "Drama"], language: "English", runtime: 101,
    director: "Richard Linklater", cast: ["Ethan Hawke", "Julie Delpy"],
    ratings: { imdb: 8.1, rottenTomatoes: 100, metacritic: 77 },
    synopsis: "Two strangers meet on a train and spend one night walking and talking through Vienna before going their separate ways."
  },
  {
    id: "the-grand-budapest-hotel-2014", title: "The Grand Budapest Hotel", originalTitle: null, year: 2014,
    genres: ["Comedy", "Drama"], language: "English", runtime: 99,
    director: "Wes Anderson", cast: ["Ralph Fiennes", "Tony Revolori", "Saoirse Ronan"],
    ratings: { imdb: 8.1, rottenTomatoes: 92, metacritic: 88 },
    synopsis: "The legendary concierge of a famous European hotel and his lobby boy are swept up in the theft of a priceless painting and a battle for a family fortune."
  },
  {
    id: "knives-out-2019", title: "Knives Out", originalTitle: null, year: 2019,
    genres: ["Mystery", "Comedy", "Thriller"], language: "English", runtime: 130,
    director: "Rian Johnson", cast: ["Daniel Craig", "Ana de Armas", "Chris Evans"],
    ratings: { imdb: 7.9, rottenTomatoes: 97, metacritic: 82 },
    synopsis: "When a wealthy crime novelist dies at his 85th birthday party, a gentleman detective interrogates his dysfunctional family."
  },
  {
    id: "arrival-2016", title: "Arrival", originalTitle: null, year: 2016,
    genres: ["Sci-Fi", "Drama", "Mystery"], language: "English", runtime: 116,
    director: "Denis Villeneuve", cast: ["Amy Adams", "Jeremy Renner", "Forest Whitaker"],
    ratings: { imdb: 7.9, rottenTomatoes: 94, metacritic: 81 },
    synopsis: "A linguist is recruited to communicate with alien visitors, and learning their language begins to change how she experiences time."
  },
  {
    id: "the-matrix-1999", title: "The Matrix", originalTitle: null, year: 1999,
    genres: ["Sci-Fi", "Action"], language: "English", runtime: 136,
    director: "Lana & Lilly Wachowski", cast: ["Keanu Reeves", "Laurence Fishburne", "Carrie-Anne Moss"],
    ratings: { imdb: 8.7, rottenTomatoes: 83, metacritic: 73 },
    synopsis: "A hacker learns that his reality is a simulation built by machines, and joins a rebellion to free humanity."
  },
  {
    id: "venom-2018", title: "Venom", originalTitle: null, year: 2018,
    genres: ["Action", "Sci-Fi"], language: "English", runtime: 112,
    director: "Ruben Fleischer", cast: ["Tom Hardy", "Michelle Williams", "Riz Ahmed"],
    ratings: { imdb: 6.6, rottenTomatoes: 30, metacritic: 35 },
    synopsis: "Journalist Eddie Brock bonds with an alien symbiote that gives him powers and a voracious, wisecracking appetite."
  },
  {
    id: "bohemian-rhapsody-2018", title: "Bohemian Rhapsody", originalTitle: null, year: 2018,
    genres: ["Drama"], language: "English", runtime: 134,
    director: "Bryan Singer", cast: ["Rami Malek", "Lucy Boynton", "Gwilym Lee"],
    ratings: { imdb: 7.9, rottenTomatoes: 60, metacritic: 49 },
    synopsis: "The story of Queen and Freddie Mercury, from the band's formation to their legendary Live Aid performance in 1985."
  },
  {
    id: "the-notebook-2004", title: "The Notebook", originalTitle: null, year: 2004,
    genres: ["Romance", "Drama"], language: "English", runtime: 123,
    director: "Nick Cassavetes", cast: ["Ryan Gosling", "Rachel McAdams", "Gena Rowlands"],
    ratings: { imdb: 7.8, rottenTomatoes: 53, metacritic: 53 },
    synopsis: "In a nursing home, a man reads a love story aloud to a woman with dementia: the tale of a summer romance in 1940s South Carolina."
  },
  {
    id: "eternal-sunshine-2004", title: "Eternal Sunshine of the Spotless Mind", originalTitle: null, year: 2004,
    genres: ["Romance", "Sci-Fi", "Drama"], language: "English", runtime: 108,
    director: "Michel Gondry", cast: ["Jim Carrey", "Kate Winslet", "Kirsten Dunst"],
    ratings: { imdb: 8.3, rottenTomatoes: 92, metacritic: 89 },
    synopsis: "After a painful breakup, a man undergoes a procedure to erase his ex from his memory — then fights to hold on to her as she disappears."
  },
  {
    id: "whiplash-2014", title: "Whiplash", originalTitle: null, year: 2014,
    genres: ["Drama"], language: "English", runtime: 106,
    director: "Damien Chazelle", cast: ["Miles Teller", "J.K. Simmons", "Paul Reiser"],
    ratings: { imdb: 8.5, rottenTomatoes: 94, metacritic: 89 },
    synopsis: "An ambitious young drummer is pushed to his breaking point by a ruthless conservatory instructor."
  },
  {
    id: "the-shining-1980", title: "The Shining", originalTitle: null, year: 1980,
    genres: ["Horror", "Drama"], language: "English", runtime: 146,
    director: "Stanley Kubrick", cast: ["Jack Nicholson", "Shelley Duvall", "Danny Lloyd"],
    ratings: { imdb: 8.4, rottenTomatoes: 83, metacritic: 68 },
    synopsis: "A writer takes a winter caretaker job at an isolated mountain hotel, where a sinister presence slowly takes hold of him."
  },
  {
    id: "everything-everywhere-2022", title: "Everything Everywhere All at Once", originalTitle: null, year: 2022,
    genres: ["Action", "Comedy", "Sci-Fi"], language: "English", runtime: 139,
    director: "Daniel Kwan & Daniel Scheinert", cast: ["Michelle Yeoh", "Ke Huy Quan", "Stephanie Hsu"],
    ratings: { imdb: 7.8, rottenTomatoes: 93, metacritic: 81 },
    synopsis: "An overwhelmed laundromat owner discovers she must connect with parallel-universe versions of herself to stop a threat to the multiverse."
  },
  {
    id: "toy-story-1995", title: "Toy Story", originalTitle: null, year: 1995,
    genres: ["Comedy", "Drama"], language: "English", runtime: 81,
    director: "John Lasseter", cast: ["Tom Hanks", "Tim Allen", "Don Rickles"],
    ratings: { imdb: 8.3, rottenTomatoes: 100, metacritic: 96 },
    synopsis: "A cowboy doll feels threatened when a flashy new space-ranger action figure becomes his owner's favourite toy."
  },
  {
    id: "shaun-of-the-dead-2004", title: "Shaun of the Dead", originalTitle: null, year: 2004,
    genres: ["Comedy", "Horror"], language: "English", runtime: 99,
    director: "Edgar Wright", cast: ["Simon Pegg", "Nick Frost", "Kate Ashfield"],
    ratings: { imdb: 7.9, rottenTomatoes: 92, metacritic: 76 },
    synopsis: "A directionless London salesman tries to win back his girlfriend and reconcile with his mother — in the middle of a zombie apocalypse."
  },
  {
    id: "the-babadook-2014", title: "The Babadook", originalTitle: null, year: 2014,
    genres: ["Horror", "Drama"], language: "English", runtime: 94,
    director: "Jennifer Kent", cast: ["Essie Davis", "Noah Wiseman"],
    ratings: { imdb: 6.8, rottenTomatoes: 98, metacritic: 86 },
    synopsis: "A widowed mother and her troubled son are haunted by a menacing figure from a mysterious children's book."
  },
  {
    id: "moon-2009", title: "Moon", originalTitle: null, year: 2009,
    genres: ["Sci-Fi", "Drama", "Mystery"], language: "English", runtime: 97,
    director: "Duncan Jones", cast: ["Sam Rockwell", "Kevin Spacey"],
    ratings: { imdb: 7.8, rottenTomatoes: 90, metacritic: 67 },
    synopsis: "Near the end of a three-year solo stint mining helium on the far side of the moon, an astronaut makes a discovery that upends everything he knows."
  },

  // ───────────────────────────── Korean ─────────────────────────────
  {
    id: "parasite-2019", title: "Parasite", originalTitle: "기생충", year: 2019,
    genres: ["Thriller", "Drama", "Comedy"], language: "Korean", runtime: 132,
    director: "Bong Joon Ho", cast: ["Song Kang-ho", "Lee Sun-kyun", "Cho Yeo-jeong"],
    ratings: { imdb: 8.5, rottenTomatoes: 99, metacritic: 96 },
    synopsis: "A poor family schemes its way into working for a wealthy household, until an unexpected discovery turns the con into something much darker."
  },
  {
    id: "oldboy-2003", title: "Oldboy", originalTitle: "올드보이", year: 2003,
    genres: ["Thriller", "Mystery", "Action"], language: "Korean", runtime: 120,
    director: "Park Chan-wook", cast: ["Choi Min-sik", "Yoo Ji-tae", "Kang Hye-jung"],
    ratings: { imdb: 8.3, rottenTomatoes: 82, metacritic: 77 },
    synopsis: "Released after fifteen years of unexplained imprisonment, a man has five days to find his captor and learn why."
  },
  {
    id: "train-to-busan-2016", title: "Train to Busan", originalTitle: "부산행", year: 2016,
    genres: ["Horror", "Action", "Thriller"], language: "Korean", runtime: 118,
    director: "Yeon Sang-ho", cast: ["Gong Yoo", "Jung Yu-mi", "Ma Dong-seok"],
    ratings: { imdb: 7.6, rottenTomatoes: 94, metacritic: 72 },
    synopsis: "A zombie outbreak sweeps South Korea, and the passengers on a high-speed train from Seoul fight to survive the journey to Busan."
  },
  {
    id: "memories-of-murder-2003", title: "Memories of Murder", originalTitle: "살인의 추억", year: 2003,
    genres: ["Mystery", "Thriller", "Drama"], language: "Korean", runtime: 132,
    director: "Bong Joon Ho", cast: ["Song Kang-ho", "Kim Sang-kyung", "Park Hae-il"],
    ratings: { imdb: 8.1, rottenTomatoes: 95, metacritic: 82 },
    synopsis: "In 1986 rural South Korea, two mismatched detectives struggle to catch the country's first known serial killer."
  },
  {
    id: "the-handmaiden-2016", title: "The Handmaiden", originalTitle: "아가씨", year: 2016,
    genres: ["Romance", "Thriller", "Drama"], language: "Korean", runtime: 145,
    director: "Park Chan-wook", cast: ["Kim Min-hee", "Kim Tae-ri", "Ha Jung-woo"],
    ratings: { imdb: 8.1, rottenTomatoes: 96, metacritic: 84 },
    synopsis: "In 1930s Korea, a pickpocket is hired as maid to a Japanese heiress as part of a con artist's plot, but nothing goes as planned."
  },
  {
    id: "burning-2018", title: "Burning", originalTitle: "버닝", year: 2018,
    genres: ["Mystery", "Drama", "Thriller"], language: "Korean", runtime: 148,
    director: "Lee Chang-dong", cast: ["Yoo Ah-in", "Steven Yeun", "Jeon Jong-seo"],
    ratings: { imdb: 7.5, rottenTomatoes: 95, metacritic: 90 },
    synopsis: "An aspiring writer reconnects with a childhood acquaintance, whose new, enigmatic friend confesses an unsettling hobby."
  },
  {
    id: "decision-to-leave-2022", title: "Decision to Leave", originalTitle: "헤어질 결심", year: 2022,
    genres: ["Mystery", "Romance", "Thriller"], language: "Korean", runtime: 139,
    director: "Park Chan-wook", cast: ["Tang Wei", "Park Hae-il"],
    ratings: { imdb: 7.3, rottenTomatoes: 94, metacritic: 85 },
    synopsis: "A detective investigating a man's death on a mountain becomes infatuated with the dead man's mysterious widow."
  },

  // ───────────────────────────── Japanese ─────────────────────────────
  {
    id: "spirited-away-2001", title: "Spirited Away", originalTitle: "千と千尋の神隠し", year: 2001,
    genres: ["Drama", "Mystery"], language: "Japanese", runtime: 125,
    director: "Hayao Miyazaki", cast: ["Rumi Hiiragi", "Miyu Irino", "Mari Natsuki"],
    ratings: { imdb: 8.6, rottenTomatoes: 96, metacritic: 96 },
    synopsis: "A sullen ten-year-old wanders into a world of spirits and must work in a witch's bathhouse to free herself and her parents."
  },
  {
    id: "seven-samurai-1954", title: "Seven Samurai", originalTitle: "七人の侍", year: 1954,
    genres: ["Action", "Drama"], language: "Japanese", runtime: 207,
    director: "Akira Kurosawa", cast: ["Toshiro Mifune", "Takashi Shimura", "Keiko Tsushima"],
    ratings: { imdb: 8.6, rottenTomatoes: 100, metacritic: 98 },
    synopsis: "A poor farming village hires seven masterless samurai to defend it against bandits who return every harvest."
  },
  {
    id: "your-name-2016", title: "Your Name", originalTitle: "君の名は。", year: 2016,
    genres: ["Romance", "Drama", "Sci-Fi"], language: "Japanese", runtime: 106,
    director: "Makoto Shinkai", cast: ["Ryunosuke Kamiki", "Mone Kamishiraishi"],
    ratings: { imdb: 8.4, rottenTomatoes: 98, metacritic: 79 },
    synopsis: "A Tokyo boy and a country girl inexplicably begin swapping bodies, a connection that turns urgent as a comet approaches."
  },
  {
    id: "ringu-1998", title: "Ringu", originalTitle: "リング", year: 1998,
    genres: ["Horror", "Mystery"], language: "Japanese", runtime: 96,
    director: "Hideo Nakata", cast: ["Nanako Matsushima", "Hiroyuki Sanada", "Miki Nakatani"],
    ratings: { imdb: 7.2, rottenTomatoes: 97, metacritic: null },
    synopsis: "A reporter investigates a cursed videotape said to kill its viewers seven days after watching — and then she watches it."
  },
  {
    id: "shoplifters-2018", title: "Shoplifters", originalTitle: "万引き家族", year: 2018,
    genres: ["Drama"], language: "Japanese", runtime: 121,
    director: "Hirokazu Kore-eda", cast: ["Lily Franky", "Sakura Ando", "Kirin Kiki"],
    ratings: { imdb: 7.9, rottenTomatoes: 99, metacritic: 93 },
    synopsis: "A family of small-time shoplifters takes in a neglected girl, and the bonds that hold them together are slowly put to the test."
  },
  {
    id: "drive-my-car-2021", title: "Drive My Car", originalTitle: "ドライブ・マイ・カー", year: 2021,
    genres: ["Drama"], language: "Japanese", runtime: 179,
    director: "Ryusuke Hamaguchi", cast: ["Hidetoshi Nishijima", "Toko Miura", "Reika Kirishima"],
    ratings: { imdb: 7.5, rottenTomatoes: 97, metacritic: 91 },
    synopsis: "A grieving stage director, staging Uncle Vanya in Hiroshima, forms a quiet bond with the reserved young woman assigned to drive his car."
  },
  {
    id: "godzilla-minus-one-2023", title: "Godzilla Minus One", originalTitle: "ゴジラ-1.0", year: 2023,
    genres: ["Sci-Fi", "Action", "Drama"], language: "Japanese", runtime: 124,
    director: "Takashi Yamazaki", cast: ["Ryunosuke Kamiki", "Minami Hamabe", "Sakura Ando"],
    ratings: { imdb: 7.7, rottenTomatoes: 98, metacritic: 81 },
    synopsis: "In devastated post-war Japan, a failed kamikaze pilot confronts both his guilt and a colossal monster rising from the sea."
  },

  // ───────────────────────────── Hindi ─────────────────────────────
  {
    id: "3-idiots-2009", title: "3 Idiots", originalTitle: null, year: 2009,
    genres: ["Comedy", "Drama"], language: "Hindi", runtime: 170,
    director: "Rajkumar Hirani", cast: ["Aamir Khan", "R. Madhavan", "Sharman Joshi"],
    ratings: { imdb: 8.4, rottenTomatoes: 100, metacritic: 67 },
    synopsis: "Two friends search for their long-lost college companion, recalling how he challenged a rote-learning engineering system."
  },
  {
    id: "dangal-2016", title: "Dangal", originalTitle: null, year: 2016,
    genres: ["Drama", "Action"], language: "Hindi", runtime: 161,
    director: "Nitesh Tiwari", cast: ["Aamir Khan", "Fatima Sana Shaikh", "Sanya Malhotra"],
    ratings: { imdb: 8.3, rottenTomatoes: 88, metacritic: null },
    synopsis: "A former wrestler defies village tradition to train his daughters into world-class wrestlers."
  },
  {
    id: "andhadhun-2018", title: "Andhadhun", originalTitle: null, year: 2018,
    genres: ["Thriller", "Mystery", "Comedy"], language: "Hindi", runtime: 139,
    director: "Sriram Raghavan", cast: ["Ayushmann Khurrana", "Tabu", "Radhika Apte"],
    ratings: { imdb: 8.2, rottenTomatoes: 100, metacritic: null },
    synopsis: "A pianist pretending to be blind unwittingly becomes the only witness to a murder, setting off a chain of darkly comic twists."
  },
  {
    id: "lagaan-2001", title: "Lagaan", originalTitle: null, year: 2001,
    genres: ["Drama", "Romance"], language: "Hindi", runtime: 224,
    director: "Ashutosh Gowariker", cast: ["Aamir Khan", "Gracy Singh", "Rachel Shelley"],
    ratings: { imdb: 8.1, rottenTomatoes: 95, metacritic: 84 },
    synopsis: "In 1893, the villagers of a drought-stricken province stake their taxes on a cricket match against their British rulers."
  },
  {
    id: "drishyam-2015", title: "Drishyam", originalTitle: null, year: 2015,
    genres: ["Thriller", "Mystery", "Drama"], language: "Hindi", runtime: 163,
    director: "Nishikant Kamat", cast: ["Ajay Devgn", "Tabu", "Shriya Saran"],
    ratings: { imdb: 8.2, rottenTomatoes: null, metacritic: null },
    synopsis: "When his family is implicated in a disappearance, a cable operator with a love of cinema constructs an alibi the police cannot break."
  },
  {
    id: "kahaani-2012", title: "Kahaani", originalTitle: null, year: 2012,
    genres: ["Mystery", "Thriller"], language: "Hindi", runtime: 122,
    director: "Sujoy Ghosh", cast: ["Vidya Balan", "Parambrata Chatterjee", "Nawazuddin Siddiqui"],
    ratings: { imdb: 8.1, rottenTomatoes: null, metacritic: null },
    synopsis: "A pregnant woman arrives in Kolkata during Durga Puja to search for her missing husband, and uncovers a conspiracy."
  },
  {
    id: "ddlj-1995", title: "Dilwale Dulhania Le Jayenge", originalTitle: null, year: 1995,
    genres: ["Romance", "Comedy", "Drama"], language: "Hindi", runtime: 189,
    director: "Aditya Chopra", cast: ["Shah Rukh Khan", "Kajol", "Amrish Puri"],
    ratings: { imdb: 8.0, rottenTomatoes: null, metacritic: null },
    synopsis: "Two young Indians fall in love on a European holiday, but she is promised to another man back in Punjab — and he refuses to elope without her father's blessing."
  },

  // ───────────────────────────── Bengali ─────────────────────────────
  {
    id: "pather-panchali-1955", title: "Pather Panchali", originalTitle: "পথের পাঁচালী", year: 1955,
    genres: ["Drama"], language: "Bengali", runtime: 125,
    director: "Satyajit Ray", cast: ["Kanu Banerjee", "Karuna Banerjee", "Subir Banerjee"],
    ratings: { imdb: 8.2, rottenTomatoes: 96, metacritic: null },
    synopsis: "In a Bengal village, young Apu and his sister Durga grow up amid poverty, wonder and loss."
  },
  {
    id: "charulata-1964", title: "Charulata", originalTitle: "চারুলতা", year: 1964,
    genres: ["Drama", "Romance"], language: "Bengali", runtime: 117,
    director: "Satyajit Ray", cast: ["Madhabi Mukherjee", "Soumitra Chatterjee", "Sailen Mukherjee"],
    ratings: { imdb: 8.1, rottenTomatoes: 96, metacritic: null },
    synopsis: "In 1870s Calcutta, the lonely, gifted wife of a busy newspaper editor forms a deep bond with his literary young cousin."
  },
  {
    id: "nayak-1966", title: "Nayak", originalTitle: "নায়ক", year: 1966,
    genres: ["Drama"], language: "Bengali", runtime: 117,
    director: "Satyajit Ray", cast: ["Uttam Kumar", "Sharmila Tagore"],
    ratings: { imdb: 8.3, rottenTomatoes: null, metacritic: null },
    synopsis: "On an overnight train to Delhi, a matinee idol opens up to a young journalist and confronts the hollowness of his fame."
  },
  {
    id: "sonar-kella-1974", title: "Sonar Kella", originalTitle: "সোনার কেল্লা", year: 1974,
    genres: ["Mystery", "Thriller", "Comedy"], language: "Bengali", runtime: 120,
    director: "Satyajit Ray", cast: ["Soumitra Chatterjee", "Santosh Dutta", "Siddhartha Chatterjee"],
    ratings: { imdb: 8.5, rottenTomatoes: null, metacritic: null },
    synopsis: "Detective Feluda travels to Rajasthan to protect a boy who claims memories of a past life in a golden fortress — and the kidnappers who believe him."
  },
  {
    id: "meghe-dhaka-tara-1960", title: "Meghe Dhaka Tara", originalTitle: "মেঘে ঢাকা তারা", year: 1960,
    genres: ["Drama"], language: "Bengali", runtime: 126,
    director: "Ritwik Ghatak", cast: ["Supriya Choudhury", "Anil Chatterjee"],
    ratings: { imdb: 8.1, rottenTomatoes: null, metacritic: null },
    synopsis: "A refugee family in post-Partition Calcutta survives on the sacrifices of its eldest daughter, whose own dreams are quietly extinguished."
  },
  {
    id: "aynabaji-2016", title: "Aynabaji", originalTitle: "আয়নাবাজি", year: 2016,
    genres: ["Thriller", "Mystery", "Drama"], language: "Bengali", runtime: 147,
    director: "Amitabh Reza Chowdhury", cast: ["Chanchal Chowdhury", "Masuma Rahman Nabila", "Partha Barua"],
    ratings: { imdb: 8.6, rottenTomatoes: null, metacritic: null },
    synopsis: "A gifted Dhaka actor secretly earns his living by serving prison sentences in place of wealthy convicts — until one role traps him."
  },
  {
    id: "bhooter-bhabishyat-2012", title: "Bhooter Bhabishyat", originalTitle: "ভূতের ভবিষ্যৎ", year: 2012,
    genres: ["Comedy", "Horror"], language: "Bengali", runtime: 125,
    director: "Anik Dutta", cast: ["Swastika Mukherjee", "Parambrata Chatterjee", "Sabyasachi Chakrabarty"],
    ratings: { imdb: 8.1, rottenTomatoes: null, metacritic: null },
    synopsis: "The ghosts of an old Kolkata mansion band together to save their home from being torn down for a shopping mall."
  },

  // ───────────────────────────── Spanish ─────────────────────────────
  {
    id: "pans-labyrinth-2006", title: "Pan's Labyrinth", originalTitle: "El laberinto del fauno", year: 2006,
    genres: ["Drama", "Horror"], language: "Spanish", runtime: 118,
    director: "Guillermo del Toro", cast: ["Ivana Baquero", "Sergi López", "Maribel Verdú"],
    ratings: { imdb: 8.2, rottenTomatoes: 95, metacritic: 98 },
    synopsis: "In Franco's Spain, a girl escapes her brutal stepfather into a mythical labyrinth, where a faun sets her three dangerous tasks."
  },
  {
    id: "the-secret-in-their-eyes-2009", title: "The Secret in Their Eyes", originalTitle: "El secreto de sus ojos", year: 2009,
    genres: ["Mystery", "Thriller", "Romance"], language: "Spanish", runtime: 129,
    director: "Juan José Campanella", cast: ["Ricardo Darín", "Soledad Villamil", "Pablo Rago"],
    ratings: { imdb: 8.2, rottenTomatoes: 92, metacritic: 80 },
    synopsis: "A retired legal counselor writes a novel about an unsolved rape-murder from 1974, reopening the case and an unspoken love."
  },
  {
    id: "wild-tales-2014", title: "Wild Tales", originalTitle: "Relatos salvajes", year: 2014,
    genres: ["Comedy", "Thriller", "Drama"], language: "Spanish", runtime: 122,
    director: "Damián Szifron", cast: ["Ricardo Darín", "Érica Rivas", "Leonardo Sbaraglia"],
    ratings: { imdb: 8.1, rottenTomatoes: 95, metacritic: 77 },
    synopsis: "Six darkly comic stories of ordinary people pushed past their breaking point into spectacular revenge."
  },
  {
    id: "roma-2018", title: "Roma", originalTitle: null, year: 2018,
    genres: ["Drama"], language: "Spanish", runtime: 135,
    director: "Alfonso Cuarón", cast: ["Yalitza Aparicio", "Marina de Tavira"],
    ratings: { imdb: 7.7, rottenTomatoes: 96, metacritic: 96 },
    synopsis: "A year in the life of a live-in housekeeper for a middle-class family in 1970s Mexico City, amid domestic and political upheaval."
  },
  {
    id: "the-orphanage-2007", title: "The Orphanage", originalTitle: "El orfanato", year: 2007,
    genres: ["Horror", "Mystery", "Drama"], language: "Spanish", runtime: 105,
    director: "J. A. Bayona", cast: ["Belén Rueda", "Fernando Cayo", "Roger Príncep"],
    ratings: { imdb: 7.4, rottenTomatoes: 87, metacritic: 74 },
    synopsis: "A woman reopens the seaside orphanage where she grew up, and her adopted son begins speaking with invisible friends."
  },
  {
    id: "y-tu-mama-tambien-2001", title: "Y Tu Mamá También", originalTitle: null, year: 2001,
    genres: ["Drama", "Romance", "Comedy"], language: "Spanish", runtime: 106,
    director: "Alfonso Cuarón", cast: ["Gael García Bernal", "Diego Luna", "Maribel Verdú"],
    ratings: { imdb: 7.6, rottenTomatoes: 92, metacritic: 88 },
    synopsis: "Two teenage friends take a road trip across Mexico with an older woman, a journey that becomes far more than they bargained for."
  },
  {
    id: "the-invisible-guest-2016", title: "The Invisible Guest", originalTitle: "Contratiempo", year: 2016,
    genres: ["Mystery", "Thriller"], language: "Spanish", runtime: 106,
    director: "Oriol Paulo", cast: ["Mario Casas", "Ana Wagener", "José Coronado"],
    ratings: { imdb: 8.0, rottenTomatoes: null, metacritic: null },
    synopsis: "A businessman accused of killing his lover has three hours to build his defence with a renowned witness-preparation lawyer."
  },
  {
    id: "the-platform-2019", title: "The Platform", originalTitle: "El hoyo", year: 2019,
    genres: ["Horror", "Sci-Fi", "Thriller"], language: "Spanish", runtime: 94,
    director: "Galder Gaztelu-Urrutia", cast: ["Iván Massagué", "Zorion Eguileor", "Antonia San Juan"],
    ratings: { imdb: 7.0, rottenTomatoes: 79, metacritic: 73 },
    synopsis: "In a vertical prison, food descends on a platform from the top floor; those below eat only what those above leave behind."
  },
  {
    id: "rec-2007", title: "[REC]", originalTitle: null, year: 2007,
    genres: ["Horror", "Thriller"], language: "Spanish", runtime: 78,
    director: "Jaume Balagueró & Paco Plaza", cast: ["Manuela Velasco", "Ferran Terraza"],
    ratings: { imdb: 7.4, rottenTomatoes: 90, metacritic: null },
    synopsis: "A TV reporter and her cameraman follow firefighters into a Barcelona apartment building, which is sealed off as something infectious spreads inside."
  },
];
