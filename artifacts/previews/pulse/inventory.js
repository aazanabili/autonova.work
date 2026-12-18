"use strict";

window.pulseInventory=[
  {
    slug:"audi-q3",make:"Audi",name:"Audi Q3",variant:"2.0 TDI · Ambiente",
    price:14950,km:98600,registration:"05/2014",power:140,cc:1968,fuel:"diesel",automatic:false,
    folder:"audi-q3-2-0-tdi-140-ps-2-hand-navi-sitzheizun",
    images:["fe9919d7-833c-4cd2-beec-223697a47cce","d715963d-5c5f-4cdc-9341-9c9109bbc39a",
      "7fe6a371-9328-4b32-86d8-828ca090022b","cb219f50-4319-44ab-af3e-1cec79f17668",
      "9dd0fa96-8bf1-442f-be17-5ff11830fd07","dfb62e79-4773-41d5-bbb4-28e0fff52f7e"]
  },{
    slug:"bmw-420d",make:"BMW",name:"BMW 420d",variant:"Gran Coupé · M Sport",
    price:22400,km:115200,registration:"09/2017",power:190,cc:1995,fuel:"diesel",automatic:true,
    folder:"bmw-420d-gran-coupe-m-paket-steuerkette-turbo-neu-hud-kam",
    images:["a399ff62-15ae-4344-b782-220b3866d3a7","541a4e40-7121-4589-8a91-480d833b00c1","9f7788d7-e345-4c26-bdf3-c409dab9d9d1"]
  },{
    slug:"nissan-qashqai",make:"Nissan",name:"Nissan Qashqai",variant:"2.0 CVT · Tekna",
    price:9950,km:127000,registration:"03/2012",power:141,cc:1997,fuel:"petrol",automatic:true,
    folder:"nissan-qashqai-2-0-automatik-leder-panorama-kamera",
    images:["271ebaab-e479-4647-9159-ef810440d2bf","a3ae38dd-d678-4e8d-b907-108f5fa47f74","bf06f507-fbab-497e-b353-86544e6c6956","dca11175-16b2-4afc-8eed-bf3a3f02bebf"]
  },{
    slug:"opel-astra",make:"Opel",name:"Opel Astra",variant:"Sports Tourer · 1.2 Turbo",
    price:16350,km:61400,registration:"10/2021",power:130,cc:1199,fuel:"petrol",automatic:false,
    folder:"opel-astra-sports-tourer-1-2-turbo-navi-sitz-lenkradheizun",
    images:["85b53a13-78da-4367-8c26-90b0f392076f","48805959-b45f-4736-aaae-3c4a982bda53","89e0ba74-f34a-47ef-95a4-5c153218bbc1"]
  },{
    slug:"bmw-318d",make:"BMW",name:"BMW 318d",variant:"Gran Turismo · Sport Line",
    price:17800,km:107500,registration:"08/2016",power:150,cc:1995,fuel:"diesel",automatic:true,
    folder:"bmw-318d-gt",
    images:["70c8eddd-4845-4ec9-9966-88265eb658da","0bff7e1c-ab5f-48d9-ab45-f943eb678e27","409e4c2a-8dff-4844-84c5-f0fe8df9cab5"]
  },{
    slug:"vw-golf",make:"Volkswagen",name:"VW Golf VII",variant:"1.2 TSI · DSG",
    price:12490,km:79300,registration:"02/2015",power:110,cc:1197,fuel:"petrol",automatic:true,
    folder:"vw-golf-vii-1-2-tsi-dsg-automatik",
    images:["165ab629-e02b-458e-ac8c-de0ffac4262f","01debf83-19c1-42df-9056-97214e01d03d","3436f16c-d88d-43fa-a737-5744c29fcb7b"]
  }
].map(car=>({...car,photos:car.images.map(id=>`../../../public/uploads/cars/${car.folder}/${id}_md.webp`)}));
