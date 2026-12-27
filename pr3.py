facts = ["rain"]

rules = {
    "rain": "road_wet",
    "road_wet": "road_slippery",
    "road_slippery": "walk_carefully"
}

for fact in list(facts):
    if fact in rules:
        n_fact = rules[fact]
        facts.append(n_fact)
        print("New Fact : ",n_fact)
print("Final Facts:",facts)