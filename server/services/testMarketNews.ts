import { getStockData, formatStockSummary } from './marketService';
import { getRecentNews, formatNewsSummary } from './newsService';

async function testPLTR() {
  console.log('='.repeat(60));
  console.log('🧪 PLTR (Palantir) 데이터 테스트');
  console.log('='.repeat(60));
  
  console.log('\n📈 주가 데이터 가져오는 중...\n');
  const stockData = await getStockData('PLTR');
  
  if (stockData) {
    console.log('\n--- 상세 주가 정보 ---');
    console.log(`티커: ${stockData.ticker}`);
    console.log(`현재가: $${stockData.currentPrice}`);
    console.log(`등락률: ${stockData.changePercent?.toFixed(2)}%`);
    console.log(`거래량: ${stockData.volume?.toLocaleString()}`);
    console.log(`시가총액: $${(stockData.marketCap! / 1e9).toFixed(2)}B`);
    console.log(`전일종가: $${stockData.previousClose}`);
    console.log(`일중최고: $${stockData.dayHigh}`);
    console.log(`일중최저: $${stockData.dayLow}`);
    console.log(`50일 이동평균: $${stockData.fiftyDayAverage?.toFixed(2)}`);
    console.log(`200일 이동평균: $${stockData.twoHundredDayAverage?.toFixed(2)}`);
    console.log(`52주 최고: $${stockData.fiftyTwoWeekHigh}`);
    console.log(`52주 최저: $${stockData.fiftyTwoWeekLow}`);
    console.log(`PER: ${stockData.peRatio?.toFixed(2)}`);
    console.log(`EPS: $${stockData.eps?.toFixed(2)}`);
    console.log(`배당수익률: ${stockData.dividendYield ? (stockData.dividendYield * 100).toFixed(2) + '%' : 'N/A'}`);
    
    console.log('\n--- 요약 ---');
    console.log(formatStockSummary(stockData));
  } else {
    console.log('❌ 주가 데이터를 가져오지 못했습니다.');
  }
  
  console.log('\n📰 관련 뉴스 가져오는 중...\n');
  const news = await getRecentNews('PLTR Palantir', 5);
  
  if (news.length > 0) {
    console.log('\n--- 최신 뉴스 ---');
    news.forEach((item, i) => {
      console.log(`\n${i + 1}. ${item.title}`);
      console.log(`   출처: ${item.source || 'Unknown'}`);
      console.log(`   날짜: ${item.pubDate}`);
      console.log(`   링크: ${item.link}`);
    });
    
    console.log('\n--- 뉴스 요약 ---');
    console.log(formatNewsSummary(news));
  } else {
    console.log('❌ 관련 뉴스를 가져오지 못했습니다.');
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('✅ 테스트 완료');
  console.log('='.repeat(60));
}

testPLTR().catch(console.error);
