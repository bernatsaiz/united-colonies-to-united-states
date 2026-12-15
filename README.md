# United Colonies to United States

*The birth of a new country, seen through the newspapers of the thirteen colonies, 1770–1783*

**[Visit the website](https://bernatsaiz.com/united-colonies-to-united-states/)**

[![The opening of the website](screenshots/hero.jpg)](https://bernatsaiz.com/united-colonies-to-united-states/)

An interactive data visualization that follows the break with Britain in the language of the colonial press. It counts, month by month, the names and words used in 4,167 issues of 34 newspapers.

By Bernat Saiz Pascual. Made for Major Studio 1, MS Data Visualization, The New School, 2026.

## The archive

Every issue that survives is one mark, first on a timeline by newspaper and then on a map of the twelve towns where they were printed. Clicking an issue opens its pages.

![Every surviving issue on a timeline, one row per newspaper](screenshots/archive-timeline.jpg)

![The issues piled on a map of the towns where they were printed](screenshots/archive-map.jpg)

## The words

Each chart follows two words, or two groups of names: *reconciliation* and *independence*, *United Colonies* and *United States*, and the British and American names for the land and for its people. The space between the two lines takes the colour of the side used more, and each month shows a quotation from a newspaper.

![The curves of reconciliation and independence](screenshots/words.jpg)

## The search

Readers can search the archive for their own words and compare them.

![The word search, comparing independence, liberty, tea and king](screenshots/search.jpg)

## Method

The names come from Richard Merritt, who in the 1960s classified the names that newspapers gave to the colonies and their inhabitants as British or American. This project counts them in every text of the digitised archive and continues after 1775, where his study ended. Each value is the share of a month's texts that contain a word, averaged over three months.

The words are counted without regard to their context, and the results have not yet been checked by reading a sample of the texts. They should be read as indications. The section "About this project" of the website explains the method and its limits.

## This repository

It holds the code and the data of the website, which GitHub Pages publishes from here.

| Folder | Content |
|---|---|
| `index.html`, `css/`, `js/` | The page, written in HTML, CSS and JavaScript with d3 |
| `data/` | The counts and the list of issues, in JSON |
| `media/` | The opening video and the images |
| `screenshots/` | The images of this README |

To see it on your computer, open the folder with a local server, such as `python3 -m http.server`.

The data analysis (Python notebooks), the design process and the full record of the use of AI are in the private repository handed in for the course. The comments of the code are kept there too. The code of the website was written with AI (Claude Code), from my ideas, decisions and corrections.

## Sources and credits

- **Newspapers:** [Chronicling America](https://www.loc.gov/collections/chronicling-america/), Library of Congress, in the [Revolution Crossroads](https://huggingface.co/RevolutionCrossroads) datasets of the Smithsonian Institution and the Library of Congress.
- **Method:** Richard L. Merritt, "Public Opinion in Colonial America", *Public Opinion Quarterly* 27, no. 3 (1963), and "The Emergence of American Nationalism", *American Quarterly* 17, no. 2 (1965); Elisabetta Cecconi, "From 'British Subjects' to 'American People'", *Token* 12 (2021).
- **Charts of the words:** adapted from Mike Bostock, ["Difference Chart"](https://observablehq.com/@d3/difference-chart), Observable.
- **Map:** Atlas of Historical County Boundaries, The Newberry Library (CC BY-NC-SA); coastline and lakes from [Natural Earth](https://www.naturalearthdata.com/), through [world-atlas](https://github.com/topojson/world-atlas).
- **Typefaces:** Cormorant Garamond, IM Fell English and IBM Plex Sans (SIL Open Font License).
