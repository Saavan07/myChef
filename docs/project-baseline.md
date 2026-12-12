# How myChef started

In Spring 2026, Ayush Chandra, Sam Tewari, Tanish Mittal and I worked on myChef for CS 222 at the University of Illinois Urbana-Champaign. We wanted to connect the recipes a student picked for the week with the groceries they actually needed to buy.

I worked on the frontend prototype, ingredient matching, quantity aggregation and manual shopping items. [My shopping list changes](https://github.com/Saavan07/myChef/commit/1458c7636f40cf36b028e7dcdf87d7d026950106) touched the browser and our early Python backend. My teammates worked on the Express and MySQL integration. We also designed, tested and debugged together.

Our application code ended at original commit `955e779`. The final course documentation ended at `088a585` in `SP26-UIUC-CS222/Team-26.002`. See the [commit map](original-commit-map.txt) and [publication history](publication-history.md) for the cleaned copy.

## After the course

- [October 13](verification.md). I reproduced the prototype, reconstructed the missing development schema from the API, fixed a foreign key collation issue, cleaned up dependencies and documented the setup.
- [October 24](cooking-week-verification.md). I connected dated dinners, measured groceries, pantry updates and cooking records. This work also introduced authenticated sessions and a constrained meal swap assistant.
- [December](verification-current.md). I continued the project with a SwiftUI app, a new web interface, shared planning rules, recipe variations, an offline kitchen, budgeting, a cooking companion, a private journal and ways to share dinner with a friend. I used AI assistance for implementation, testing and the [recipe illustrations](recipe-art.md).

Our retrospective left several questions open. Could we plan around food already at home? Could a friend share the version of a meal they cooked? What if you got halfway through a recipe and had to put your phone down? Those questions shaped [the current app](../README.md). Live grocery stock and prices still need a reliable source. For now you can record what a store actually sells and see where estimates fill the gaps.
