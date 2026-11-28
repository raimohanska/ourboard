// biome.precommit.json turns off type-aware rules, which make Biome index the whole project
// and add about a second to every commit. CI still runs them via `yarn lint`.
module.exports = {
    "*": ["biome check --write --error-on-warnings --no-errors-on-unmatched --config-path=biome.precommit.json"],
}
