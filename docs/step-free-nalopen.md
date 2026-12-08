# Drempelvrij (`step_free`) nalopen

De chip **Buggy / rolstoel** in de planner laat alleen plekken zien die je vanaf de weg bekijkt of die het label `step_free` hebben. Op 2026-12-09 zijn alleen de zekere plekken gelabeld (migratie `20261209000010_step_free_labels.sql`). Overpass/OSM lag eruit, dus deze lijst is niet met `wheelchair=*`-tags uit OSM gecontroleerd.

Controleer een plek (website, bellen of ter plekke) en voeg het label toe met:

```sql
UPDATE locations SET tags = array_append(tags, 'step_free')
WHERE slug = '<slug>' AND NOT ('step_free' = ANY(tags));
```

## Al gelabeld
keukenhof · lam-museum · boulevard-noordwijk · vuurtoren-noordwijk · witte-kerk-noordwijkerhout · bloemencorso-bollenstreek · huis-ter-duin · kinderboerderij-t-schaapsherdertje

## Waarschijnlijk drempelvrij — eerst nalopen
- [ ] tulip-experience
- [ ] bloemenmozaieken-de-zilk
- [ ] reuzenrad-bella-vista (kan een rolstoel in de gondel?)
- [ ] kinderboerderij-saksenhoeve
- [ ] kinderboerderij-poelepetaat
- [ ] kinderboerderij-de-klaprooshof
- [ ] brownies-downies-noordwijkerhout
- [ ] landgoed-kasteel-keukenhof (deels grindpaden)
- [ ] jub-holland
- [ ] museum-de-zwarte-tulp

## Twijfel of waarschijnlijk niet
ruine-van-teylingen · kasteel-leeuwenhorst · sint-bartholomeuskerk-voorhout · voorhout-bloemendorp · boerhaave-voorhout · hogeveense-molen · windmolen-de-zwaan · the-tulip-barn · keukenhofbos · pluktuin-lisse-centrum · pluktuin-noordwijkerhout · de-tulperij

## Horeca
Op Huis ter Duin na heeft geen enkele horecazaak het label. Routes met de chip **Buggy / rolstoel** krijgen daardoor nauwelijks een eetstop. Je kunt de horeca nalopen, of de planner horeca zonder label laten toestaan met een melding. Dat tweede is een ontwerpkeuze die nog open staat.
