// Fictional students. No credentials, no access to real accounts.
const lessons = {
  Programming: `React.js|Build a counter with useState
Python|Write a word frequency counter
JavaScript|Filter a list of products by price
Node.js|Create a JSON endpoint for a reading list
TypeScript|Define an interface for a product
Java|Model a library book with a class
C++|Sort a vector of student scores
Git|Create a branch and merge a change
HTML|Build an accessible registration form
CSS|Make a responsive three-column grid
Flutter|Build a stateless profile widget
Kotlin|Create a list of nullable strings and filter it
Swift|Design a SwiftUI counter
Rust|Compare borrowing and ownership with a string
Go|Write a tiny HTTP handler
Docker|Containerize a hello world app
Linux|Find the ten largest files in a test folder
Next.js|Add a dynamic route for an article
Express.js|Add input validation to a POST handler
MongoDB|Group sample orders by city
PostgreSQL|Join a books table with authors
Django|Register a model in the admin panel
Flask|Serve a JSON list of recipes
GraphQL|Define a schema for courses
Unity|Move a cube with keyboard controls`,
  Design: `UI/UX Design|Sketch a three-screen onboarding flow
Figma|Turn a button into a reusable component
Illustrator|Draw a simple logo using geometric shapes
Photoshop|Combine two photos using a layer mask
Canva|Create a two-color event invitation
Typography|Pair two fonts for a magazine cover
Brand strategy|Write a positioning statement for a cafe
Motion graphics|Animate a title with easing
Blender|Model a cup with a handle
Product design|Prototype a one-handed checkout
Logo design|Explore three versions of one monogram
Illustration|Draw a character using five shapes
Wireframing|Map a mobile search journey
Design systems|Define spacing and color tokens
Procreate|Create a custom texture brush`,
  "Data Science": `Data Analysis|Compare monthly sales using a pivot table
SQL|Rank the top sellers in each city
Pandas|Clean a CSV with missing values
NumPy|Normalize a numeric array
Power BI|Build a sales dashboard with slicers
Tableau|Visualize changes in regional sales
Excel|Match two tables using XLOOKUP
R programming|Plot a distribution with ggplot2
Machine learning|Split sample data into training and test sets
Statistics|Compare the mean and median with an outlier
Deep learning|Train a small digit classifier
NLP|Compare word frequencies across two articles
Computer vision|Find edges in a landscape photo
Data engineering|Schedule a CSV import
Apache Spark|Aggregate a small event log
Time series|Plot a seven-day moving average
Data visualization|Choose a chart for a monthly trend
Probability|Simulate a thousand coin tosses
Linear algebra|Transform a point with a matrix
Matplotlib|Annotate peaks on a line chart`,
  Languages: `Spoken English|Introduce yourself without reading notes
Hindi|Ask for directions to the station
Telugu|Practise greetings for different times of day
Tamil|Order breakfast using three sentences
Spanish|Describe your family in five sentences
French|Ask for a train ticket
German|Describe your daily routine
Japanese|Write your first five hiragana
Korean|Read five Hangul syllables
Mandarin|Practise the four tones with ma
Marathi|Introduce a classmate to a friend
Kannada|Ask for a bus route
Malayalam|Name five foods and describe a favourite
Bengali|Practise a short market conversation
Italian|Ask for a table at a restaurant`,
  Music: `Guitar|Switch between two open chords
Piano|Play a C major scale slowly
Violin|Practise straight bow strokes on open strings
Drums|Keep a steady four-beat groove
Singing|Warm up with a gentle five-note scale
Flute|Hold a clear sustained note
Ukulele|Play a steady downstroke pattern
Music theory|Build major triads from intervals
Audio editing|Remove a pause from a voice recording
Beat production|Program an original eight-step rhythm`,
  Other: `Public speaking|Deliver a one-minute introduction
Photography|Shoot a portrait using window light
Video editing|Cut a one-minute campus story
Digital marketing|Define an audience for a student event
SEO|Map keywords to three blog pages
Copywriting|Rewrite a product headline five ways
Content writing|Outline an article with three sections
Entrepreneurship|Draft five customer interview questions
Project management|Create a Kanban board for a group project
Chess|Find a fork in a practice position
Debating|Support an argument with two pieces of evidence
Creative writing|Write a scene without dialogue
Podcasting|Record a thirty-second introduction
Resume writing|Turn a project into a measurable achievement
Interview prep|Answer a question using the STAR method`,
};
export const skills = Object.entries(lessons).flatMap(([category, rows]) =>
  rows.split("\n").map((row) => {
    const [teach, task] = row.split("|");
    return { category, teach, task };
  }),
);
const first =
  "Aarav Priya Kevin Maya Sam Ananya Kabir Ella Jay Riya Vikram Noor Arjun Aditi Dev Tara Neha Zoya Neil Isha".split(
    " ",
  );
const last =
  "Sharma Patel Chen Brooks Wilson Rao Singh Davis Carter Kapoor".split(" ");
const campuses = [
  "Northbridge College",
  "Lakeview Institute",
  "Cedar Arts College",
  "Riverbend Tech",
  "Hillcrest University",
  "Westbrook College",
  "Sunrise Academy",
  "Parkfield University",
  "Pine Valley Institute",
  "Eastgate College",
];
export function seed(run) {
  skills.forEach(({ teach, category, task }, i) => {
    const uid = "demo-" + i,
      name = first[i % 20] + " " + last[(i + Math.floor(i / 20)) % 10];
    const learn = skills[(i + 37) % 100].teach;
    const time = [
      "Weekday evenings",
      "Saturday mornings",
      "Sunday afternoons",
      "Weekends after 5 pm",
      "Friday afternoons",
    ][i % 5];
    run(
      "INSERT OR IGNORE INTO users(id,name,college,about,availability,avatar,demo) VALUES(?,?,?,?,?,?,1)",
      uid,
      name,
      campuses[(i * 3) % 10],
      "I teach " +
        teach +
        " through short projects. My next learning goal is " +
        learn +
        ".",
      time + " IST",
      ["🐼", "🦉", "🐳", "🚀", "🌻", "🦊", "🐸", "🎨", "🌵", "🐯"][i % 10],
    );
    run(
      "INSERT OR IGNORE INTO posts VALUES(?,?,?,?,?,?,?)",
      "skill-" + i,
      uid,
      teach,
      learn,
      category,
      ["Advanced", "Expert", "Intermediate", "Beginner"][i % 4],
      task +
        ". Bring your questions and we can work through them step by step.",
    );
    run(
      "INSERT OR IGNORE INTO thoughts VALUES(?,?,?,?,?)",
      "idea-" + i,
      uid,
      teach + " practice challenge: " + task + ". What would you try next?",
      Date.now() - i * 3600000,
      null,
    );
  });
}
