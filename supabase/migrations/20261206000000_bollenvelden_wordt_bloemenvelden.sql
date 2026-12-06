-- "Bollenveld(en)" heet voortaan overal "bloemenveld(en)".
-- Vervangt de tekst in alle tekstkolommen (text, varchar, text[], jsonb) van
-- locations, routes, route_stops en route_waypoints. Slugs, URL's/foto-paden,
-- categorieën en statussen blijven ongewijzigd, zodat links en koppelingen werken.
-- Het omgevingslabel 'Bollenvelden' in routes.environment wordt 'Bloemenvelden'
-- (zelfde waarde als het filter in app/[locale]/routes/page.tsx).

do $$
declare
  col record;
  expr text;
begin
  for col in
    select table_name, column_name, data_type, udt_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name in ('locations', 'routes', 'route_stops', 'route_waypoints')
      and (data_type in ('text', 'character varying', 'jsonb')
           or (data_type = 'ARRAY' and udt_name in ('_text', '_varchar')))
      and column_name !~* '(slug|url|image|photo|foto|gpx|file|source|category|status|phase|^id$|_id$)'
  loop
    -- Bloembollenveld → Bloemenveld, daarna bollenveld → bloemenveld
    expr := format(
      $f$replace(replace(replace(replace(%1$s, 'Bloembollenveld', 'Bloemenveld'), 'bloembollenveld', 'bloemenveld'), 'Bollenveld', 'Bloemenveld'), 'bollenveld', 'bloemenveld')$f$,
      case
        when col.data_type = 'jsonb' then format('%I::text', col.column_name)
        when col.data_type = 'ARRAY' then format('array_to_string(%I, chr(31))', col.column_name)
        else format('%I', col.column_name)
      end
    );

    expr := case
      when col.data_type = 'jsonb' then format('(%s)::jsonb', expr)
      when col.data_type = 'ARRAY' then format('string_to_array(%s, chr(31))::%s', expr,
                                               case col.udt_name when '_varchar' then 'varchar[]' else 'text[]' end)
      else expr
    end;

    execute format(
      'update public.%I set %I = %s where %s ilike %L',
      col.table_name, col.column_name, expr,
      case
        when col.data_type = 'jsonb' then format('%I::text', col.column_name)
        when col.data_type = 'ARRAY' then format('array_to_string(%I, chr(31))', col.column_name)
        else format('%I', col.column_name)
      end,
      '%bollenveld%'
    );
  end loop;
end $$;
