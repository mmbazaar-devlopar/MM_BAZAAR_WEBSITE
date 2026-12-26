-- Idempotent full definition of the catalog-wide bilingual search function.
CREATE OR REPLACE FUNCTION public.mmb_search_products(p_query text, p_limit integer DEFAULT 40, p_offset integer DEFAULT 0, p_category_id text DEFAULT NULL::text, p_min_price numeric DEFAULT NULL::numeric, p_max_price numeric DEFAULT NULL::numeric, p_in_stock_only boolean DEFAULT false)
 RETURNS TABLE(product_id text, relevance real)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
with raw as (select left(coalesce(p_query,''),120) raw_term),
normalized as (select raw_term,public.mmb_normalize_search(raw_term) query_text from raw),
tokens as (
 select n.*,
  array(select distinct t from unnest(regexp_split_to_array(n.query_text,'[[:space:]]+')) t
   where length(t)>1 and translate(t::text,'0123456789','') <> '' and t not in ('the','and','for','with','from','এর','ও','এবং','জন্য','cheap','affordable','budget','under','below','within','less','than','price','কম','দামের','দাম','সস্তা','টাকার','টাকা','taka','মধ্যে','মূল্যে','রেঞ্জে','red','black','white','blue','green','pink','yellow','brown','gray','grey','লাল','কালো','সাদা','নীল','সবুজ','গোলাপি','হলুদ','বাদামি','ধূসর')) useful_tokens,
  case
   when n.query_text in ('burqa','burka','borka','borkha','borqa','বোরকা','বোরখা','বুরকা') then array['burqa','burka','borka','borkha','borqa','abaya']
   when n.query_text in ('panjabi','punjabi','pajabi','পাঞ্জাবি','পাঞ্জাবী','kurta') then array['panjabi','punjabi','pajabi','kurta']
   when n.query_text in ('saree','sari','shari','শাড়ি','শাড়ি') then array['saree','sari','shari','shadi']
   when n.query_text in ('shirt','shirts','tshirt','t-shirt','শার্ট','গেঞ্জি') then array['shirt','shirts','tshirt','t-shirt']
   when n.query_text in ('পোশাক','জামা','কাপড়','কাপড়','clothes','clothing','apparel','garment','garments') then array['dress','dresses','clothing','clothes','apparel','wear','garment','garments']
   else array[]::text[] end alias_tokens,
  case
   when n.raw_term ~* '(^|[^a-z])red([^a-z]|$)' or n.raw_term like '%লাল%' then 'red'
   when n.raw_term ~* '(^|[^a-z])black([^a-z]|$)' or n.raw_term like '%কালো%' then 'black'
   when n.raw_term ~* '(^|[^a-z])white([^a-z]|$)' or n.raw_term like '%সাদা%' then 'white'
   when n.raw_term ~* '(^|[^a-z])blue([^a-z]|$)' or n.raw_term like '%নীল%' then 'blue'
   when n.raw_term ~* '(^|[^a-z])green([^a-z]|$)' or n.raw_term like '%সবুজ%' then 'green'
   when n.raw_term ~* '(^|[^a-z])pink([^a-z]|$)' or n.raw_term like '%গোলাপি%' then 'pink'
   when n.raw_term ~* '(^|[^a-z])yellow([^a-z]|$)' or n.raw_term like '%হলুদ%' then 'yellow'
   when n.raw_term ~* '(^|[^a-z])brown([^a-z]|$)' or n.raw_term like '%বাদামি%' then 'brown'
   when n.raw_term ~* '(^|[^a-z])(gray|grey)([^a-z]|$)' or n.raw_term like '%ধূসর%' then 'gray'
   else null end color_intent,
  n.raw_term ~* '(কম[[:space:]]*দামের|সস্তা|cheap|affordable|low[[:space:]]*price|budget)' prefers_low_price,
  nullif(substring(translate(n.raw_term,'০১২৩৪৫৬৭৮৯','0123456789') from '(?:under|below|within|less than|টাকার মধ্যে|এর মধ্যে|দামের মধ্যে)[^0-9]*([0-9]{2,7})'),'')::numeric price_ceiling,
  case when n.raw_term ~* '(women|woman|ladies|lady|female|মেযে|মেয়ে|মেয়ে|মহিলা|নারী)' then 'women'
       when n.raw_term ~* '(^|[^a-z])(men|mens|man|gents)([^a-z]|$)|পুরুষ|ছেলে|cheleder|purushder' then 'men'
       when n.raw_term ~* '(kids|kid|baby|children|child|বাচ্চা|শিশু|বেবি|bachcha|bachchader|shishu|shishuder|bebi)' then 'kids' else null end gender_intent,
  n.raw_term ~* '(fashion|winter wear|dress|dresses|clothes|clothing|apparel|garment|shirt|shirts|tshirt|t-shirt|trouser|trousers|pants|pant|jacket|hoodie|sweater|coat|saree|sari|abaya|borkha|burqa|kurti|gown|panjabi|jumpsuit|romper|onesie|jersey|sweatshirt|shacket|nighty|nightie|pajama|pyjama|blouse|frock|skirt|jeans|leggings|পাঞ্জাবি|পাঞ্জাবী|শাড়ি|শাড়ি|শার্ট|টি-শার্ট|গেঞ্জি|ড্রেস|পোশাক|জামা|কাপড়|কাপড়|হুডি|জ্যাকেট|বোরকা|বোরখা|কুর্তি|নাইটি)' clothing_intent,
  n.raw_term ~* '(shoe|shoes|footwear|sandal|slipper|জুতা|জুতো|স্যান্ডেল|স্লিপার)' footwear_intent,
  n.raw_term ~* '(polish|cream|deodorant|spray|protector|cleaner|wax|care|পলিশ|ক্রিম|স্প্রে|পরিষ্কার)' footwear_care_intent
 from normalized n
),
source as (
 select p.id,p.title,p.price,p.stock,p.variant_stock,p.colors,p.search_keywords,p.description,p.brand,c.name category_name,
  public.mmb_normalize_search(concat_ws(' ',
  p.title,p.brand,p.description,c.name,p.supplier_category_raw,p.sizes::text,p.colors::text,
  CASE
    WHEN p.supplier_category_raw ~* '(skin[[:space:]]*care)' THEN 'skin care skincare sunscreen sunblock face wash cleanser moisturizer serum toner ampoule ত্বকের যত্ন স্কিন কেয়ার রূপচর্চা'
    WHEN p.supplier_category_raw ~* '(kitchen[[:space:]]*item)' THEN 'kitchen kitchenware cookware cooking রান্নাঘর কিচেন রান্না'
    WHEN p.supplier_category_raw ~* '(men.?s?[[:space:]]*(fashion|winter wear)|^men fashion$|পাঞ্জাবি)' THEN 'men mens menswear men fashion clothing clothes apparel wear ছেলেদের পোশাক'
    WHEN p.supplier_category_raw ~* '(women.?s?[[:space:]]*(fashion|winter wear)|^women fashion$)' THEN 'women ladies womenswear women fashion clothing clothes apparel winter wear মেয়েদের পোশাক'
    WHEN p.supplier_category_raw ~* '(baby care|baby item|kids.*winter wear|winter jacket for kids)' THEN 'baby kids child children infant toddler বাচ্চা শিশু বেবি'
    WHEN p.supplier_category_raw ~* '(jewellery|jewelry)' THEN 'jewelry jewellery ornaments necklace earring bangle bracelet গয়না গহনা জুয়েলারি'
    WHEN p.supplier_category_raw ~* '(health[[:space:]]*&?[[:space:]]*fitness|health care device|fitness equipment)' THEN 'health wellness fitness exercise workout gym স্বাস্থ্য ফিটনেস ব্যায়াম'
    WHEN p.supplier_category_raw ~* '(mobile accessories)' THEN 'mobile phone smartphone accessories মোবাইল ফোন মোবাইল এক্সেসরিজ'
    WHEN p.supplier_category_raw ~* '(speaker[[:space:]]*&?[[:space:]]*microphone)' THEN 'speaker microphone mic audio sound headphones'
    WHEN p.supplier_category_raw ~* '(^camera$)' THEN 'camera cameras cctv security ip ক্যামেরা সিসিটিভি'
    WHEN p.supplier_category_raw ~* '(smart watch|ladies watch)' THEN 'watch watches smartwatch wristwatch ঘড়ি ঘড়ি হাতঘড়ি হাতঘড়ি'
    WHEN p.supplier_category_raw ~* '(hair care)' THEN 'hair care hair oil serum treatment চুলের যত্ন হেয়ার কেয়ার'
    WHEN p.supplier_category_raw ~* '(ladies bag)' THEN 'bag bags handbag backpack purse wallet ব্যাগ হ্যান্ডব্যাগ'
    WHEN p.supplier_category_raw ~* '(^borkha$)' THEN 'women ladies clothing apparel abaya burqa borkha মেয়েদের পোশাক বোরকা বোরখা'
    WHEN p.supplier_category_raw ~* '(inner for women)' THEN 'women ladies clothing innerwear মেয়েদের পোশাক'
    WHEN p.supplier_category_raw ~* '(top[[:space:]]*&?[[:space:]]*pants)' THEN 'women ladies clothing top pants মেয়েদের পোশাক'
    WHEN p.supplier_category_raw ~* '(foot care)' THEN 'foot care feet nail care পায়ের যত্ন পায়ের যত্ন'
    WHEN p.supplier_category_raw ~* '(food supplement)' THEN 'food supplement nutrition supplement health খাদ্য পরিপূরক'
    WHEN p.supplier_category_raw ~* '(comforter set)' THEN 'comforter blanket bedding bed set home textiles কম্ফোর্টার কম্বল বিছানা'
    WHEN p.supplier_category_raw ~* '(customize gift items)' THEN 'gift gifts customized personalized photo frame উপহার কাস্টমাইজড গিফট'
    WHEN p.supplier_category_raw ~* '(fashion[[:space:]]*&?[[:space:]]*beuty)' THEN 'fashion beauty cosmetics makeup'
    WHEN p.supplier_category_raw ~* '(home[[:space:]]*esisential)' THEN 'home household home essentials ঘরের জিনিস গৃহস্থালি'
    ELSE ''
  END
)) searchable,
  public.mmb_normalize_search(concat_ws(' ',p.title,p.brand,c.name,p.supplier_category_raw)) fuzzy_text,
  public.mmb_normalize_search(coalesce(p.title,'')) normalized_title,
  t.query_text,t.useful_tokens,cardinality(t.useful_tokens) token_count,t.alias_tokens,t.color_intent,t.prefers_low_price,t.price_ceiling,t.gender_intent,t.clothing_intent,t.footwear_intent,t.footwear_care_intent
 from public.products p left join public.categories c on c.id=p.category_id cross join tokens t
 where t.query_text<>'' and cardinality(t.useful_tokens)>0 and coalesce(p.is_active,false)=true
  and (p_category_id is null or p.category_id=p_category_id)
  and p.price>=coalesce(p_min_price,0) and p.price<=least(coalesce(p_max_price,999999999),coalesce(t.price_ceiling,999999999))
  and (not coalesce(p_in_stock_only,false) or coalesce(p.stock,0)>0 or exists(
   select 1 from jsonb_each_text(case when jsonb_typeof(p.variant_stock)='object' then p.variant_stock else '{}'::jsonb end) v(key,quantity)
   where v.quantity ~ '^[0-9]+$' and v.quantity::integer>0))
  and not (t.query_text in ('panjabi','punjabi','pajabi','পাঞ্জাবি','পাঞ্জাবী','kurta')
       and coalesce(c.name,'') not ilike '%man fashion%'
       and p.title not ilike '%পাঞ্জাব%'
       and true)
  and (t.gender_intent is null or case t.gender_intent
    when 'women' then (coalesce(p.title,'')||' '||coalesce(c.name,'')||' '||coalesce(p.supplier_category_raw,'')) ~* '(women|woman|ladies|lady|female|মেযে|মেয়ে|মেয়ে|মহিলা|নারী)' and coalesce(p.title,'') !~* '(men|man|mens|gents|পুরুষ|ছেলে|kids|kid|baby|children|child|বাচ্চা|শিশু|বেবি)'
    when 'men' then (coalesce(p.title,'')||' '||coalesce(c.name,'')||' '||coalesce(p.supplier_category_raw,'')) ~* '(^|[^a-z])(men|mens|man|gents)([^a-z]|$)|পুরুষ|ছেলে'
      and coalesce(p.title,'') !~* '(women|woman|ladies|lady|female|মেযে|মেয়ে|মেয়ে|মহিলা|নারী|kids|kid|baby|children|child|বাচ্চা|শিশু|বেবি)'
      and NOT (coalesce(p.supplier_category_raw,'') ~* '(women.?s?[[:space:]]*(fashion|winter wear)|^women fashion$)' AND coalesce(p.title,'') !~* '(^|[^a-z])(men|mens|man|gents)([^a-z]|$)')
    when 'kids' then (coalesce(p.title,'')||' '||coalesce(c.name,'')||' '||coalesce(p.supplier_category_raw,'')) ~* '(kids|kid|baby|children|child|বাচ্চা|শিশু|বেবি)' and coalesce(p.title,'') !~* '(women|woman|ladies|lady|female|men|man|mens|gents|পুরুষ|মহিলা|নারী)'
    else true end)
  and (not t.clothing_intent or (
    (coalesce(p.supplier_category_raw,'') ~* '(men.?s?[[:space:]]*(fashion|winter wear)|women.?s?[[:space:]]*(fashion|winter wear)|borkha|inner for women|top[[:space:]]*&?[[:space:]]*pants|kids.*winter wear|winter jacket for kids|^পাঞ্জাবি$)'
      or p.title ~* '(shirt|shirts|tshirt|t-shirt|trouser|trousers|pants|pant|jacket|hoodie|sweater|coat|dress|saree|sari|abaya|borkha|burqa|kurti|gown|panjabi|jumpsuit|romper|onesie|jersey|sweatshirt|shacket|nighty|nightie|pajama|pyjama|blouse|frock|skirt|jeans|leggings|শাড়ি|শাড়ি|শার্ট|টি-শার্ট|গেঞ্জি|ড্রেস|পোশাক|জামা|কাপড়|কাপড়|হুডি|জ্যাকেট|বোরকা|বোরখা|পাঞ্জাবি|পাঞ্জাবী|কুর্তি|নাইটি)')
    and coalesce(p.title,'') !~* '(watch|watches|ঘড়ি|ঘড়ি|smartwatch|bag|wallet|backpack|necklace|earring|jewell?ery|shoe|shoes|sandal|slipper|স্লিপার|জুতা|জুতো|স্যান্ডেল|towel|lock|carrier|safety|refrigerator|cabinet|protector|trimmer|shaver|wrist brace|balaclava)'
  ))
  and (not t.footwear_intent or t.footwear_care_intent or coalesce(p.title,'') !~* '(polish|cream|deodorant|spray|protector|cleaner|wax)')
  and (t.color_intent is null or case t.color_intent
   when 'red' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])red([^a-z]|$)|লাল'
   when 'black' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])black([^a-z]|$)|কালো'
   when 'white' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])white([^a-z]|$)|সাদা'
   when 'blue' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])blue([^a-z]|$)|নীল'
   when 'green' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])green([^a-z]|$)|সবুজ'
   when 'pink' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])pink([^a-z]|$)|গোলাপি'
   when 'yellow' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])yellow([^a-z]|$)|হলুদ'
   when 'brown' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])brown([^a-z]|$)|বাদামি'
   when 'gray' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])(gray|grey)([^a-z]|$)|ধূসর'
   else true end)
),
scored as (
 select s.*,
  (case when s.normalized_title=s.query_text then 240.0
        when s.normalized_title like s.query_text||'%' then 160.0
        when s.normalized_title like '%'||s.query_text||'%' then 120.0 else 0 end
   +m.matched_count*30.0
   +case when s.searchable like '%'||s.query_text||'%' then 45.0 else 0 end
   +case when cardinality(s.alias_tokens)>0 and exists(
     select 1 from unnest(s.alias_tokens) a(token)
     join regexp_split_to_table(s.searchable,'[[:space:]]+') kw(word) on kw.word=a.token
   ) then 200.0 else 0 end) score
 from source s
 cross join lateral (
  select count(*) filter(where hit) matched_count
  from (
   select q.token,
    exists(
     select 1 from regexp_split_to_table(s.fuzzy_text,'[[:space:]]+') w(word)
     where w.word=q.token
       or w.word=any(case
         when q.token in ('women','woman','ladies','lady','female') then array['women','woman','ladies','lady','female']
         when q.token in ('men','man','mens','gents') then array['men','man','mens','gents']
         when q.token in ('kids','kid','baby','children','child') then array['kids','kid','baby','children','child']
         when q.token in ('ঘড়ি','ঘড়ি','হাতঘড়ি','হাতঘড়ি','ওয়াচ','ওয়াচ','ghori','ghodi') then array['watch','watches']
         when q.token in ('স্মার্ট','smart') then array['smart','smartwatch']
         when q.token in ('ক্যামেরা','camera','cam','সিসিটিভি','cctv') then array['camera','cameras','cctv','ip']
         when q.token in ('হেডফোন','headphone','headphones','headset') then array['headphone','headphones','headset']
         when q.token in ('ইয়ারফোন','ইয়ারফোন','earphone','earphones') then array['earphone','earphones','headphone','headphones','neckband']
         when q.token in ('ইয়ারবাডস','ইয়ারবাডস','earbuds','earbud','airpods') then array['earbuds','earbud','earubuds','airpods','earphone','earphones','headphone','headphones']
         when q.token in ('কিচেন','কিচেনের','রান্নাঘর','রান্না','kitchen','kitchenware','cookware') then array['kitchen','kitchenware','cookware','cooking','রান্নাঘর','কিচেন','রান্না']
         when q.token in ('ব্যাগ','ব্যাগের','bag','bags','handbag','backpack','purse','wallet') then array['bag','bags','handbag','backpack','purse','wallet','ব্যাগ','হ্যান্ডব্যাগ']
         when q.token in ('মোবাইল','ফোন','mobail','fono','mobile','phone','smartphone') then array['mobile','phone','smartphone','mobiles','মোবাইল','ফোন']
         when q.token in ('জুয়েলারি','জুয়েলারি','গয়না','গহনা','jewellery','jewelry','jewelery') then array['jewellery','jewelry','jewelery','ornament','necklace','earring','bangle','bracelet','গয়না','গহনা','জুয়েলারি']
         when q.token in ('লাইট','আলো','light','lamp','led','torch') then array['light','lights','lamp','led','torch','flashlight','লাইট','আলো']
         when q.token in ('বই','বইয়ের','book','books') then array['book','books','study','learning','educational','বই']
         when q.token in ('কম্ফোর্টার','কম্বল','comforter','blanket','bedding') then array['comforter','blanket','bedding','bed','কম্ফোর্টার','কম্বল']
         when q.token in ('পারফিউম','আতর','সুগন্ধি','perfume','fragrance','attar') then array['perfume','fragrance','attar','পারফিউম','আতর','সুগন্ধি']
         when q.token in ('চুল','চুলের','hair','হেয়ার','হেয়ার') then array['hair','haircare','চুল','হেয়ার','হেয়ার']
         when q.token in ('ত্বক','ত্বকের','স্কিন','স্কিনকেয়ার','স্কিনকেয়ার','skincare','skin') then array['skin','skincare','sunscreen','sunblock','cleanser','moisturizer','serum','toner','ত্বক','স্কিন','স্কিনকেয়ার','স্কিনকেয়ার']
         when q.token in ('ফিটনেস','ব্যায়াম','ব্যায়াম','fitness','exercise','workout','gym') then array['fitness','exercise','workout','gym','health','ফিটনেস','ব্যায়াম','ব্যায়াম']
         when q.token in ('সাপ্লিমেন্ট','supplement','nutrition') then array['supplement','nutrition','food','সাপ্লিমেন্ট']
         when q.token in ('ট্রিমার','শেভার','trimmer','shaver') then array['trimmer','shaver','hair','remover','ট্রিমার','শেভার']
         when q.token in ('ল্যাপটপ','laptop','computer','notebook') then array['laptop','computer','notebook','ল্যাপটপ']
         when q.token in ('মাইক্রোফোন','mic','microphone') then array['microphone','mic','মাইক্রোফোন']
         when q.token in ('স্পিকার','speaker') then array['speaker','speakers','স্পিকার']
         when q.token in ('খেলনা','toy','toys','game') then array['toy','toys','game','খেলনা']
         when q.token in ('স্টেশনারি','stationery','pen','pencil','notebook') then array['stationery','pen','pencil','notebook','স্টেশনারি']
         when q.token in ('গিফট','উপহার','gift','gifts') then array['gift','gifts','customized','personalized','উপহার','গিফট']
         when q.token in ('essential','essentials','esisential','home') then array['essential','essentials','esisential','home','household','ঘর','গৃহস্থালি']
         when q.token in ('ড্রেস','dress','dresses','dres','জামা','পোশাক','কাপড়','কাপড়','clothes','clothing','apparel','garment','garments','jama','poshak','kapor') then array['dress','dresses','clothes','clothing','apparel','garment','garments','wear','shirt','shirts','tshirt','t-shirt','trouser','trousers','pants','jacket','hoodie','sweater','coat','saree','sari','abaya','borkha','burqa','kurti','gown','panjabi','jumpsuit','romper','onesie','jersey','sweatshirt','shacket','nighty','nightie','pajama','pyjama','blouse','frock','skirt','jeans','leggings','top']
         when q.token in ('বাচ্চাদের','বাচ্চা','শিশুদের','শিশু','বেবি','শিশুর','bachcha','bachchader','shishu','shishuder','baby','bebi') then array['kids','kid','baby','children','child','toddler','infant']
         when q.token in ('ড্রেস','dress','dresses','dres','জামা','পোশাক','কাপড়','কাপড়','clothes','clothing','apparel','garment','garments','jama','poshak','kapor') then array['dress','dresses','clothes','clothing','apparel','garment','garments','wear','shirt','shirts','tshirt','t-shirt','trouser','trousers','pants','jacket','hoodie','sweater','coat','saree','sari','abaya','borkha','burqa','kurti','gown','panjabi','jumpsuit','romper','onesie','jersey','sweatshirt','shacket','nighty','nightie','pajama','pyjama','blouse','frock','skirt','jeans','leggings','top']
          when q.token in ('পোশাক','জামা','কাপড়','কাপড়','poshak','jama','kapor','clothes','clothing') then array['dress','dresses','clothing','clothes','wear','apparel','garment','garments']
         when q.token in ('মেযেদের','মেয়েদের','মেয়েদের','নারীদের','মহিলাদের','meyeder','mohilader') then array['women','woman','ladies','lady','female']
         when q.token in ('ছেলেদের','পুরুষদের','cheleder','purushder') then array['men','mens','man','male','gents']
         when q.token in ('ঘড়ি','ঘড়ি','হাতঘড়ি','হাতঘড়ি','ওয়াচ','ওয়াচ','ghori','ghodi') then array['watch','watches']
         when q.token in ('স্মার্ট','smart') then array['smart','smartwatch']
         when q.token in ('ক্যামেরা','camera','cam','সিসিটিভি','cctv') then array['camera','cameras','cctv','ip']
         when q.token in ('হেডফোন','headphone','headphones','headset') then array['headphone','headphones','headset']
         when q.token in ('ইয়ারফোন','ইয়ারফোন','earphone','earphones') then array['earphone','earphones','headphone','headphones','neckband']
         when q.token in ('ইয়ারবাডস','ইয়ারবাডস','earbuds','earbud','airpods') then array['earbuds','earbud','earubuds','airpods','earphone','earphones','headphone','headphones']
         when q.token in ('কিচেন','কিচেনের','রান্নাঘর','রান্না','kitchen','kitchenware','cookware') then array['kitchen','kitchenware','cookware','cooking','রান্নাঘর','কিচেন','রান্না']
         when q.token in ('ব্যাগ','ব্যাগের','bag','bags','handbag','backpack','purse','wallet') then array['bag','bags','handbag','backpack','purse','wallet','ব্যাগ','হ্যান্ডব্যাগ']
         when q.token in ('মোবাইল','ফোন','mobail','fono','mobile','phone','smartphone') then array['mobile','phone','smartphone','mobiles','মোবাইল','ফোন']
         when q.token in ('জুয়েলারি','জুয়েলারি','গয়না','গহনা','jewellery','jewelry','jewelery') then array['jewellery','jewelry','jewelery','ornament','necklace','earring','bangle','bracelet','গয়না','গহনা','জুয়েলারি']
         when q.token in ('লাইট','আলো','light','lamp','led','torch') then array['light','lights','lamp','led','torch','flashlight','লাইট','আলো']
         when q.token in ('বই','বইয়ের','book','books') then array['book','books','study','learning','educational','বই']
         when q.token in ('কম্ফোর্টার','কম্বল','comforter','blanket','bedding') then array['comforter','blanket','bedding','bed','কম্ফোর্টার','কম্বল']
         when q.token in ('পারফিউম','আতর','সুগন্ধি','perfume','fragrance','attar') then array['perfume','fragrance','attar','পারফিউম','আতর','সুগন্ধি']
         when q.token in ('চুল','চুলের','hair','হেয়ার','হেয়ার') then array['hair','haircare','চুল','হেয়ার','হেয়ার']
         when q.token in ('ত্বক','ত্বকের','স্কিন','স্কিনকেয়ার','স্কিনকেয়ার','skincare','skin') then array['skin','skincare','sunscreen','sunblock','cleanser','moisturizer','serum','toner','ত্বক','স্কিন','স্কিনকেয়ার','স্কিনকেয়ার']
         when q.token in ('ফিটনেস','ব্যায়াম','ব্যায়াম','fitness','exercise','workout','gym') then array['fitness','exercise','workout','gym','health','ফিটনেস','ব্যায়াম','ব্যায়াম']
         when q.token in ('সাপ্লিমেন্ট','supplement','nutrition') then array['supplement','nutrition','food','সাপ্লিমেন্ট']
         when q.token in ('ট্রিমার','শেভার','trimmer','shaver') then array['trimmer','shaver','hair','remover','ট্রিমার','শেভার']
         when q.token in ('ল্যাপটপ','laptop','computer','notebook') then array['laptop','computer','notebook','ল্যাপটপ']
         when q.token in ('মাইক্রোফোন','mic','microphone') then array['microphone','mic','মাইক্রোফোন']
         when q.token in ('স্পিকার','speaker') then array['speaker','speakers','স্পিকার']
         when q.token in ('খেলনা','toy','toys','game') then array['toy','toys','game','খেলনা']
         when q.token in ('স্টেশনারি','stationery','pen','pencil','notebook') then array['stationery','pen','pencil','notebook','স্টেশনারি']
         when q.token in ('গিফট','উপহার','gift','gifts') then array['gift','gifts','customized','personalized','উপহার','গিফট']
         when q.token in ('essential','essentials','esisential','home') then array['essential','essentials','esisential','home','household','ঘর','গৃহস্থালি']
         when q.token in ('শাড়ি','শাড়ি','শারী','shari','shadi') then array['saree','sari']
         when q.token in ('জুতা','জুতো','juta','juto') then array['shoe','shoes','footwear']
         when q.token in ('মোবাইল','ফোন','mobail','fono') then array['mobile','phone']
         when q.token in ('হুডি','hudi') then array['hoodie','hoodies']
         when q.token in ('জ্যাকেট','jacket') then array['jacket','jackets']
         when q.token in ('শার্ট','টি-শার্ট','গেঞ্জি','shirt','tshirt','t-shirt','shart') then array['shirt','shirts','tshirt','t-shirt','tee']
         else array[]::text[] end)
       or exists (
         select 1 from regexp_split_to_table(s.searchable,'[[:space:]]+') kw(word)
         where kw.word=any(case
           when q.token in ('burqa','burka','borka','borkha','borqa','বোরকা','বোরখা','বুরকা') then array['burqa','burka','borka','borkha','borqa','abaya']
           when q.token in ('panjabi','punjabi','pajabi','পাঞ্জাবি','পাঞ্জাবী','kurta') then array['panjabi','punjabi','pajabi','kurta']
           when q.token in ('saree','sari','shari','শাড়ি','শাড়ি') then array['saree','sari','shari','shadi']
           when q.token in ('shirt','shirts','tshirt','t-shirt','শার্ট','গেঞ্জি') then array['shirt','shirts','tshirt','t-shirt']
           when q.token in ('পোশাক','জামা','কাপড়','কাপড়','poshak','jama','kapor','clothes','clothing') then array['dress','dresses','clothing','clothes','wear','apparel','garment','garments']
           else array[]::text[] end)
       )
      or (length(q.token)>=3 and w.word like q.token||'%')
      
      or (length(q.token)>=5 and left(w.word,1)=left(q.token,1) and extensions.levenshtein_less_equal(w.word,q.token,1)<=1)
      or (length(q.token)>=5 and length(w.word)=length(q.token) and exists(
       select 1 from generate_series(1,length(q.token)-1) i
       where substring(w.word from 1 for i-1)=substring(q.token from 1 for i-1)
        and substring(w.word from i for 1)=substring(q.token from i+1 for 1)
        and substring(w.word from i+1 for 1)=substring(q.token from i for 1)
        and substring(w.word from i+2)=substring(q.token from i+2)
      ))
    ) hit
   from unnest(s.useful_tokens) q(token)
  ) token_matches
 ) m
 where m.matched_count>=case when s.token_count<=2 then s.token_count when s.token_count=3 then 2 else greatest(2,ceil(s.token_count*0.7)::integer) end
  or (cardinality(s.alias_tokens)>0 and exists(
    select 1 from unnest(s.alias_tokens) a(token)
    join regexp_split_to_table(s.searchable,'[[:space:]]+') kw(word) on kw.word=a.token
  ))
)
select id,
 case when prefers_low_price then (100000.0/greatest(price,1))+(score/10000.0) else score end::real
from scored where score>0
order by 2 desc,id
limit least(greatest(coalesce(p_limit,40),1),500)
offset greatest(coalesce(p_offset,0),0);
$function$
;
