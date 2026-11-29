# DS Lab 01

> [!info] Source
> Tasks: [[Lab 01 Tasks.ipynb]]. Official solutions: [[Lab 01 Tasks - Solutions.ipynb]].
> Covers: [[DS L03 - Data Formats and Collection]]

## Task 1: JSON parsing

Download `http://mlg.ucd.ie/modules/python/europe.json`, parse it, then:
1. Print each country name with its capital.
2. Extract the population of each country.
3. Report the percentage that are EU members.
4. Export to CSV with a header line.

> [!success]- Answer (official, condensed)
> ```python
> import urllib.request, json, csv
>
> url = "http://mlg.ucd.ie/modules/python/europe.json"
> response = urllib.request.urlopen(url)
> raw_json = response.read().decode("utf-8")
> europe_data = json.loads(raw_json)
> countries = europe_data["countries"]
>
> for country in countries:
>     # make sure the JSON has the format we expect
>     if "name" in country and "capital" in country:
>         print(f"{country['name']} = {country['capital']}")
>
> eu_count = 0
> for country in countries:
>     if country["eu_member"]:
>         eu_count += 1
> percentage = (eu_count / len(countries)) * 100
> print(f"{eu_count} out of {len(countries)} ({percentage:.1f}%)")
>
> with open("europe.csv", "w", encoding="utf-8", newline="") as fout:
>     fields = ["name", "code", "capital", "population", "area_km2", "eu_member", "currency"]
>     writer = csv.DictWriter(fout, fieldnames=fields)
>     writer.writeheader()
>     for country in countries:
>         writer.writerow(country)
> ```
> The solution also wraps downloading, parsing and writing in `try`/`except`.

## Task 2: XML parsing

Download `http://mlg.ucd.ie/modules/python/contacts.xml`, parse it, then:
1. Extract each contact's name, email and phone into a list of dictionaries, and print them.
2. Export to CSV.

> [!success]- Answer (official, condensed)
> ```python
> import xml.etree.ElementTree
>
> raw_xml = urllib.request.urlopen(
>     "http://mlg.ucd.ie/modules/python/contacts.xml").read().decode("utf-8")
> tree = xml.etree.ElementTree.fromstring(raw_xml)
>
> contacts = []
> for entry in tree.findall("contact"):
>     name_elem = entry.find("name")
>     email_elem = entry.find("email")
>     phone_elem = entry.find("phone")
>     # edge case: a contact missing a field
>     if name_elem is not None and email_elem is not None and phone_elem is not None:
>         contacts.append({"name": name_elem.text.strip(),
>                          "email": email_elem.text.strip(),
>                          "phone": phone_elem.text.strip()})
>     else:
>         print("Warning: Skipping contact with missing or empty fields")
> ```
> Then export using the same `DictWriter` pattern.

## What to notice

- `fromstring()` parses a string. The lecture's `parse()` reads a file.
- `open(..., newline="")` stops `csv` writing blank lines on some systems.
- Always check that the expected fields exist, as real data has gaps.
