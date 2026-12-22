# Nutrition Guidance

The API turns amounts into two hints. Both compare with published references. Neither says that a product is healthy or safe, and neither is medical advice.

## Levels

`low`, `medium` or `high` for fat, saturated fat, sugars and sodium of packaged products, by the [UK front-of-pack guidance](https://assets.publishing.service.gov.uk/media/5a80cd03ed915d74e33fc7c5/FoP_Nutrition_labelling_UK_guidance.pdf) of 2016. India has no such scheme in force. "Low" includes the first amount, and "high" starts above the second.

| Nutrient | Food, 100 g | Drink, 100 ml |
| --- | --- | --- |
| Fat | 3 g, 17.5 g | 1.5 g, 8.75 g |
| Saturated fat | 1.5 g, 5 g | 0.75 g, 2.5 g |
| Sugars | 5 g, 22.5 g | 2.5 g, 11.25 g |
| Sodium | 120 mg, 600 mg | 120 mg, 300 mg |

The sodium amounts are the salt amounts of the guidance divided by 2.5. Fresh foods get no levels, because a fresh nut or date is not a warning. The extra limits of the guidance for large portions are not used.

## Daily Shares

The percentage of a day's reference for an average adult, in 100 g or 100 ml and in one serving when its size is known. The references are those of Indian labels: 2000 kcal energy, 67 g fat, 22 g saturated fat, 2 g trans fat, 50 g added sugar and 2000 mg sodium ([FSSAI Labelling and Display Regulations, 2020](https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf), regulation 5(3)(b)).

## Unknown Amounts

A nutrient without an amount has no level and no share. A client says "unknown" and never shows it as zero.
