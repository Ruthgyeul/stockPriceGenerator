# Changelog

## [1.2.0](https://github.com/Ruthgyeul/stockPriceGenerator/compare/v1.1.0...v1.2.0) (2026-12-12)


### Features

* accept custom model functions ([4b6f013](https://github.com/Ruthgyeul/stockPriceGenerator/commit/4b6f0135e49f5e9556c22f5c5ad59e997010a4db)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add GARCH(1,1) model ([cd3658d](https://github.com/Ruthgyeul/stockPriceGenerator/commit/cd3658d04e7123766a863d5aa83b3fb4b63908f4)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add generate command ([c2b53e0](https://github.com/Ruthgyeul/stockPriceGenerator/commit/c2b53e0eff5f070db7e6b9ff4c54a39dbb048e19)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add interactive demo page ([f0d3ce2](https://github.com/Ruthgyeul/stockPriceGenerator/commit/f0d3ce271fdf2dc05d6e02b14d9a746f66ec5cfb)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add lightweight-charts and ApexCharts adapters ([dccd4e3](https://github.com/Ruthgyeul/stockPriceGenerator/commit/dccd4e3308f302e549506a82e0c0ed2e22b65603)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add optional WebSocket transport via ws peer dependency ([17bd72e](https://github.com/Ruthgyeul/stockPriceGenerator/commit/17bd72e7edc1e4db73f078d3ede99642979cf964)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add returns, realized volatility, and max drawdown helpers ([8b4ea1b](https://github.com/Ruthgyeul/stockPriceGenerator/commit/8b4ea1be25acbefc96c389843f8f9fa26afcbffe)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add serve command ([2d33054](https://github.com/Ruthgyeul/stockPriceGenerator/commit/2d3305498c356f17e88c2ec2d574872f2a157d43)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add SSE mock price server under the server subpath ([9a46c33](https://github.com/Ruthgyeul/stockPriceGenerator/commit/9a46c33dbf348674d9b34694c6ea8eec04b976fb)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add Student-t innovations ([f0facd0](https://github.com/Ruthgyeul/stockPriceGenerator/commit/f0facd0c1581b02f3935f38e62aec023acb67518)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* add useStockPrice hook under the react subpath ([57d4148](https://github.com/Ruthgyeul/stockPriceGenerator/commit/57d41486e9fded7b510a5ed0074dbfca60b60ed8)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* let lightweight-charts adapters return branded time types ([fc840b5](https://github.com/Ruthgyeul/stockPriceGenerator/commit/fc840b58fd8e272831af0bccd8ee0818babadf6a)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)
* support scheduled shock and halt events ([e4d5736](https://github.com/Ruthgyeul/stockPriceGenerator/commit/e4d5736274c3ffad50489ef5093c7a7af7760abc)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)


### Bug Fixes

* apply the GARCH stationarity check only to GARCH ([b72a4c1](https://github.com/Ruthgyeul/stockPriceGenerator/commit/b72a4c12a4d72878274d70ee7973c0bb4421fa8d)), closes [#53](https://github.com/Ruthgyeul/stockPriceGenerator/issues/53)

## [1.1.0](https://github.com/Ruthgyeul/stockPriceGenerator/compare/v1.0.1...v1.1.0) (2026-12-12)


### Features

* add Brownian bridge endPrice ([abfd508](https://github.com/Ruthgyeul/stockPriceGenerator/commit/abfd50841b28d0892bb994c2461a088af37f0027)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add daily price limits ([6ea221a](https://github.com/Ruthgyeul/stockPriceGenerator/commit/6ea221a86d9688b2d4acc4ca8041f35e5522f07f)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add decimals option ([645281b](https://github.com/Ruthgyeul/stockPriceGenerator/commit/645281b43106c02b5b0f2af5a93ec0fb0e4d0ee3)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add delistingThreshold option ([c22040f](https://github.com/Ruthgyeul/stockPriceGenerator/commit/c22040f3f77f19ec9047e58a0a7f53d99ca155da)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add getCandles with intra-candle paths ([ec059bc](https://github.com/Ruthgyeul/stockPriceGenerator/commit/ec059bc0cb0c7c2b7b788a3faa3c5687ca3662b8)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add onTick with change and changePercent ([eb10036](https://github.com/Ruthgyeul/stockPriceGenerator/commit/eb10036bbe97ceeb14afcab40be014e34ee5743e)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add readable stream adapter ([0c52065](https://github.com/Ruthgyeul/stockPriceGenerator/commit/0c520652df6cb141a2b4d9f0e28c00976f17f7bd)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add resume as an alias of continue ([8117896](https://github.com/Ruthgyeul/stockPriceGenerator/commit/8117896d16d1296f0ee949d6005fc0f1d0b610bd)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add scenario presets ([2a8bf7a](https://github.com/Ruthgyeul/stockPriceGenerator/commit/2a8bf7a62807b2b8f057b3ca1b7bc23053ed1521)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add startDate and timeframe with timestamps in results ([1a14efe](https://github.com/Ruthgyeul/stockPriceGenerator/commit/1a14efe612f44d7064c1a73b3491f8f46165dd30)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add stepsPerYear option ([3d0eeae](https://github.com/Ruthgyeul/stockPriceGenerator/commit/3d0eeae4639a40013f7d90ba3f475dc93400273c)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add StockPriceOptionsError with error codes ([e282ea5](https://github.com/Ruthgyeul/stockPriceGenerator/commit/e282ea5a70bb39541772df6aa0dde3bcdb8b910b)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add sync and async price iterators ([f33cda4](https://github.com/Ruthgyeul/stockPriceGenerator/commit/f33cda4489242914a291f32257ca6e727a9506b4)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* add tickSize with a KRX preset ([96d643b](https://github.com/Ruthgyeul/stockPriceGenerator/commit/96d643bf5a1bf7d7a2311cdb6ec85112d2f03b7a)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* allow min or max to be set independently ([e00c049](https://github.com/Ruthgyeul/stockPriceGenerator/commit/e00c049a0cbaf2f6bfb46545d7189587175f42c0)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* cap length and validate interval ([4f30d2d](https://github.com/Ruthgyeul/stockPriceGenerator/commit/4f30d2d1884f98950d4a20bea3e6bb939dab3d59)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* generate volume correlated with price moves ([f050adf](https://github.com/Ruthgyeul/stockPriceGenerator/commit/f050adf248dece8a0e991046890852d6466c7215)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* skip weekends and holidays ([66c157f](https://github.com/Ruthgyeul/stockPriceGenerator/commit/66c157fa9edaba7b8a61b9a117cf07f6a4a6166b)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* support trading hours with time zones ([3a83da8](https://github.com/Ruthgyeul/stockPriceGenerator/commit/3a83da8c2dec07d5e286e84d5e2193f46911d50d)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* validate numeric, integer, and enum options ([c1429b1](https://github.com/Ruthgyeul/stockPriceGenerator/commit/c1429b16ad729acb0b94a7ffc2e537e1048693f9)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)
* validate volatility when creating a generator ([dff06cd](https://github.com/Ruthgyeul/stockPriceGenerator/commit/dff06cd9e6bb8d1d07d668710d05c4b99cf03493)), closes [#50](https://github.com/Ruthgyeul/stockPriceGenerator/issues/50)

## [1.0.1](https://github.com/Ruthgyeul/stockPriceGenerator/compare/v1.0.0...v1.0.1) (2026-12-12)


### Bug Fixes

* apply step and dataType formatting to the start price ([6cfa584](https://github.com/Ruthgyeul/stockPriceGenerator/commit/6cfa584d94f9cc7e8276a334a669a6d6b6d48d11)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* draw min/max pullback from the seeded source ([4978eca](https://github.com/Ruthgyeul/stockPriceGenerator/commit/4978ecaad161d6f023f83d1fc6e39c5c55fbd749)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* export the Algorithm type from the package entry ([9aebc2d](https://github.com/Ruthgyeul/stockPriceGenerator/commit/9aebc2de01cc08f144410434925f7487c36ce296)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* fire onStop and onComplete when stopping a paused generator ([989a536](https://github.com/Ruthgyeul/stockPriceGenerator/commit/989a53689f0c133c3d01be8815a5fefbe89e17fa)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* honor stop and pause called from onPrice ([76aa0c6](https://github.com/Ruthgyeul/stockPriceGenerator/commit/76aa0c6835b60c0996fb9221efce0590831fddab)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* ignore continue before start ([8310d4e](https://github.com/Ruthgyeul/stockPriceGenerator/commit/8310d4e532058baf373eaaf41577135e02e4034d)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* isolate errors thrown from onError and normalize non-Error throws ([4441be4](https://github.com/Ruthgyeul/stockPriceGenerator/commit/4441be412c1e08516b1dd7e18c2ed15993cd2b6e)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* keep stepped prices within min/max bounds ([3c743df](https://github.com/Ruthgyeul/stockPriceGenerator/commit/3c743df37087d57af2d8911df53037e279983475)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* remove floating-point noise from fractional steps ([0e8cfaa](https://github.com/Ruthgyeul/stockPriceGenerator/commit/0e8cfaae108b03a5f75a37171066e0ad07f89663)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* report tick errors to console when no onError is set ([1998229](https://github.com/Ruthgyeul/stockPriceGenerator/commit/1998229bc0f34e8eb0e2b8162e7304651ec054fc)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* schedule ticks against target times to prevent cumulative drift ([3c51a88](https://github.com/Ruthgyeul/stockPriceGenerator/commit/3c51a88007c0c761d33c8cfedd58ea9d3da81e07)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)
* stop seeding GBM from the current time when no seed is given ([c6ed50d](https://github.com/Ruthgyeul/stockPriceGenerator/commit/c6ed50d32e2349d186ba7d65bdce4628ec42c4a7)), closes [#46](https://github.com/Ruthgyeul/stockPriceGenerator/issues/46)

## 1.0.0 (2026-07-08)


### Features

* add Ornstein-Uhlenbeck and jump-diffusion algorithms ([3f5e372](https://github.com/Ruthgyeul/stockPriceGenerator/commit/3f5e37289685b393fb0ea79d13c9094a51e08426))
* add Ornstein-Uhlenbeck and jump-diffusion algorithms ([fc08b71](https://github.com/Ruthgyeul/stockPriceGenerator/commit/fc08b71fee6534d8cc518ed9931a4e65ac10263f)), closes [#29](https://github.com/Ruthgyeul/stockPriceGenerator/issues/29)
* track the previous price via getPreviousPrice(), onPrice, and result.previousPrice ([4f84b8e](https://github.com/Ruthgyeul/stockPriceGenerator/commit/4f84b8eee264d173a9196b790f67a774da1f87d3))
* track the previous price via getPreviousPrice(), onPrice, and result.previousPrice ([742dcba](https://github.com/Ruthgyeul/stockPriceGenerator/commit/742dcba1200e56a015adbc138ad3d16c62c78473)), closes [#19](https://github.com/Ruthgyeul/stockPriceGenerator/issues/19)


### Bug Fixes

* minMax bounce logic, non-functional delisting, and continuous-generator drift ([#20](https://github.com/Ruthgyeul/stockPriceGenerator/issues/20)) ([d734149](https://github.com/Ruthgyeul/stockPriceGenerator/commit/d734149c839ef828e085f427c944622ab953a3a6))
* repeated seed, unclamped startPrice, and broken interval test ([9b698a9](https://github.com/Ruthgyeul/stockPriceGenerator/commit/9b698a9884874a3f0398d02ba5276772b2be087b))
* repeated seed, unclamped startPrice, and broken interval test ([5bfdd2f](https://github.com/Ruthgyeul/stockPriceGenerator/commit/5bfdd2f9e754c82a7ce1cfb3b2b6f68f30bc2c84))
* replace setInterval with recursive setTimeout in continuous generator ([cdbe4a8](https://github.com/Ruthgyeul/stockPriceGenerator/commit/cdbe4a88ccd07bea835200d995975f85620dfeb5))
* replace setInterval with recursive setTimeout in continuous generator ([7f9121f](https://github.com/Ruthgyeul/stockPriceGenerator/commit/7f9121f0d29ad0be70642d96040a76800a71c644)), closes [#31](https://github.com/Ruthgyeul/stockPriceGenerator/issues/31)
* validate startPrice, length, and min/max before generating prices ([fa939a6](https://github.com/Ruthgyeul/stockPriceGenerator/commit/fa939a66c0c7d9e5f93d9757c8a276ef498aabd9))
* validate startPrice, length, and min/max before generating prices ([41ef161](https://github.com/Ruthgyeul/stockPriceGenerator/commit/41ef16104bc7c254551bcdca605c49f9bf75647d)), closes [#25](https://github.com/Ruthgyeul/stockPriceGenerator/issues/25)
