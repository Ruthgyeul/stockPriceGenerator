# Changelog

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
