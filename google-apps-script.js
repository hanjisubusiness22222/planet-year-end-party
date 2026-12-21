/**
 * ==============================================================================
 * 2026 플래닛 독서학교 연말모임 - 구글 시트 실시간 연동 Apps Script
 * ==============================================================================
 * 
 * [구글 시트 탭 구성]:
 * 1. [시트1] (신청자 명단 - 자동 등록):
 *    A열: 이름 | B열: 연락처 | C열: 참석세션 | D열: 도서제목 | E열: 회비 | F열: 회비납부여부 | G열: 조배치 | H열: 기존회원 | I열: 반뱃지 | J열: 학번 | K열: 아바타코드 | L열: 아바타코디요약 | M열: 새학기한마디 | N열: 메모사항 | O열: 접수일시
 * 
 * 2. [시트2] (정산 내역 - 운영진 직접 입력):
 *    A열: 구분 | B열: 항목 및 세부내용 | C열: 거래처 | D열: 일자 | E열: 금액 | F열: 증빙(영수증 URL 또는 번호)
 * 
 * [설치 및 배포 방법]:
 * 1. 구글 스프레드시트 상단 메뉴 [확장 프로그램] > [Apps Script] 클릭
 * 2. 기존 코드를 모두 지우고 본 파일의 코드를 복사하여 붙여넣기 (Ctrl + A -> Ctrl + V)
 * 3. 상단 [저장] 아이콘(디스켓) 클릭
 * 4. 우측 상단 파란색 [배포] 버튼 > [새 배포] 클릭
 * 5. 톱니바퀴 아이콘 클릭 > [웹 앱] 선택
 * 6. 설정:
 *    - 설명: 2026 플래닛 연말모임 신청 및 정산 연동 (아바타 데이터 포함 v3)
 *    - 다음 사용자로 실행: 나 (your-email@gmail.com)
 *    - 액세스 권한이 있는 사용자: 모든 사용자 (Anyone)  <-- ★ 반드시 '모든 사용자'로 선택
 * 7. [배포] 클릭 후 승인 절차(고급 > ...으로 이동) 완료
 * 8. 생성된 "웹 앱 URL" 복사 후 환경변수에 적용
 * ==============================================================================
 */

function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    // 1번째 시트(신청자 명단) 명시적 타겟팅 (시트2가 활성화되어 있어도 안전하게 시트1에 기록)
    var sheet = ss.getSheetByName('시트1') || ss.getSheetByName('신청자명단') || ss.getSheetByName('Sheet1') || ss.getSheets()[0];
    var data = {};
    
    // 시트가 완전히 비어있는 경우 1행 헤더 자동 생성
    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        '이름', '연락처', '참석세션', '도서제목', '회비', '회비납부여부', 
        '조배치', '기존회원', '반뱃지', '학번', '아바타코드', '아바타코디요약', '새학기한마디', '메모사항', '접수일시'
      ]);
    }
    
    // 1. 요청 데이터 파싱 (JSON 또는 파라미터)
    if (e.postData && e.postData.contents) {
      try {
        data = JSON.parse(e.postData.contents);
      } catch (err) {
        data = e.parameter;
      }
    } else if (e.parameter) {
      data = e.parameter;
    }

    // 봇 스팸 차단 (허니팟 필드 체크)
    if (data.hp_check && data.hp_check.trim() !== '') {
      return ContentService.createTextOutput(JSON.stringify({ status: 'ignored' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. 컬럼 매핑 데이터 추출
    var name = data.name || data.cleanName || '';
    var phone = data.phone || '';
    var session = data.session || data.sessionLabel || '';
    var bookTitle = data.bookTitle || data.bookHint || '(선물 책 준비 중)';
    var fee = data.fee || data.totalFee || 0;
    var paymentStatus = data.paymentStatus || '입금 대기';
    var seatGroup = data.seatGroup || data.group || '';
    var existingMember = data.existingMember || data.fellowType || ''; // H열: 운영진 조배치용 기존회원 여부
    var badge = data.badge || data.memberType || '';                  // I열: 학우 선택 반 뱃지
    var studentNumber = data.studentNumber || '';
    var avatarCode = data.avatarCode || data.croquisCode || '';
    var avatarRecipe = data.avatarRecipe || data.recipe || '';
    var motto = data.motto || data.새학기한마디 || '';
    var memo = data.memo || data.메모사항 || '';
    var submittedAt = data.submittedAt || new Date().toLocaleString('ko-KR');

    // 필수 항목 누락 시 처리
    if (!name || !phone) {
      return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: 'Missing required fields' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 중복 학번(동일 요청 2회 도달) 방지 체크
    if (studentNumber && sheet.getLastRow() > 1) {
      var existingValues = sheet.getDataRange().getValues();
      for (var rIdx = 1; rIdx < existingValues.length; rIdx++) {
        if (String(existingValues[rIdx][9] || '') === String(studentNumber)) {
          return ContentService.createTextOutput(JSON.stringify({ status: 'duplicate_ignored', name: name }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    // 3. 구글 시트 행 추가:
    // [이름, 연락처, 참석세션, 도서제목, 회비, 회비납부여부, 조배치, 기존회원, 반뱃지, 학번, 아바타코드, 아바타코디요약, 새학기한마디, 메모사항, 접수일시]
    sheet.appendRow([
      name,
      phone,
      session,
      bookTitle,
      fee,
      paymentStatus,
      seatGroup,
      existingMember,
      badge,
      studentNumber,
      avatarCode,
      avatarRecipe,
      motto,
      memo,
      submittedAt
    ]);

    // 성공 응답 반환
    return ContentService.createTextOutput(JSON.stringify({ 
      status: 'success', 
      name: name,
      message: '등록이 정상 완료되었습니다.' 
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ 
      status: 'error', 
      message: error.toString() 
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

// GET 요청: 구글 시트 데이터 조회 API (신청자 명단 및 정산 내역)
function doGet(e) {
  try {
    var params = e ? (e.parameter || {}) : {};
    var action = String(params.action || '').trim();
    var token = String(params.token || '').trim();
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // -------------------------------------------------------------
    // [0] 시트 상태 진단 API (운영 점검용: 시트 탭 목록, 행 수, 최근 등록 현황)
    // URL 예: ?action=inspect&token=2099
    // -------------------------------------------------------------
    if (action === 'inspect') {
      var sheets = ss.getSheets();
      var sheetInfos = sheets.map(function(s) {
        return {
          name: s.getName(),
          lastRow: s.getLastRow(),
          lastColumn: s.getLastColumn()
        };
      });

      var targetSheet = ss.getSheetByName('시트1') || ss.getSheetByName('신청자명단') || ss.getSheetByName('Sheet1') || sheets[0];
      var rawRows = targetSheet.getDataRange().getValues();
      var recentRows = rawRows.slice(Math.max(1, rawRows.length - 5));

      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        targetSheetName: targetSheet.getName(),
        totalRows: targetSheet.getLastRow(),
        sheets: sheetInfos,
        headers: rawRows.length > 0 ? rawRows[0] : [],
        recentSample: recentRows
      }, null, 2)).setMimeType(ContentService.MimeType.JSON);
    }

    // -------------------------------------------------------------
    // [0-1] GET 방식 참가 신청 등록 지원 (어떠한 브라우저 CORS 문제도 100% 회피)
    // URL 예: ?action=register&name=...&phone=...
    // -------------------------------------------------------------
    if (action === 'register') {
      var applicantSheet = ss.getSheetByName('시트1') || 
                           ss.getSheetByName('신청자명단') || 
                           ss.getSheetByName('Sheet1') || 
                           ss.getSheets()[0];

      if (applicantSheet.getLastRow() === 0) {
        applicantSheet.appendRow([
          '이름', '연락처', '참석세션', '도서제목', '회비', '회비납부여부', 
          '조배치', '기존회원', '반뱃지', '학번', '아바타코드', '아바타코디요약', '새학기한마디', '메모사항', '접수일시'
        ]);
      }

      var regName = params.name || params.cleanName || '';
      var regPhone = params.phone || '';
      if (!regName || !regPhone) {
        return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: '이름과 연락처가 필요합니다.' }))
          .setMimeType(ContentService.MimeType.JSON);
      }

      applicantSheet.appendRow([
        regName,
        regPhone,
        params.session || params.sessionLabel || '',
        params.bookTitle || params.bookHint || '(선물 책 준비 중)',
        params.fee || params.totalFee || 0,
        params.paymentStatus || '입금 대기',
        params.seatGroup || '',
        params.existingMember || '',
        params.badge || params.memberType || '',
        params.studentNumber || '',
        params.avatarCode || params.croquisCode || '',
        params.avatarRecipe || params.recipe || '',
        params.motto || params.새학기한마디 || '',
        params.memo || params.메모사항 || '',
        new Date().toLocaleString('ko-KR')
      ]);

      return ContentService.createTextOutput(JSON.stringify({ 
        status: 'success', 
        name: regName,
        message: 'GET 방식으로 등록 완료되었습니다.' 
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // -------------------------------------------------------------
    // [1] 정산 내역 조회 (시트2: 1부, 시트3: 2부)
    // URL 파라미터 예: ?action=get_settlement 또는 ?action=get_settlement_2
    // -------------------------------------------------------------
    if (action === 'get_settlement' || action === 'get_settlement_2') {
      var parseSettlementSheet = function(targetSheet, idPrefix) {
        if (!targetSheet) return [];
        var sheetRows = targetSheet.getDataRange().getValues();
        if (sheetRows.length <= 1) return [];

        var sheetHeaders = sheetRows[0].map(function(h) { return String(h).trim(); });
        var list = [];

        for (var r = 1; r < sheetRows.length; r++) {
          var rowVals = sheetRows[r];
          // 구분(0)과 항목(1)이 모두 비어있는 행 제외 (우측 요약 칸만 있는 행 등 방지)
          var firstTwo = String(rowVals[0] || '').trim() + String(rowVals[1] || '').trim();
          var rowStr = rowVals.join('').trim();
          if (rowStr === '' || firstTwo === '') continue;

          var rowObj = { id: idPrefix + '_' + r };
          sheetHeaders.forEach(function(h, cIdx) {
            if (h) rowObj[h] = rowVals[cIdx];
          });
          list.push(rowObj);
        }
        return list;
      };

      var settlementSheet1 = ss.getSheetByName('시트2') || 
                             ss.getSheetByName('정산내역') || 
                             ss.getSheetByName('결산') || 
                             ss.getSheetByName('Sheet2') || 
                             (ss.getSheets().length > 1 ? ss.getSheets()[1] : null);

      var settlementSheet2 = ss.getSheetByName('시트3') || 
                             ss.getSheetByName('2부정산') || 
                             ss.getSheetByName('Sheet3') || 
                             (ss.getSheets().length > 2 ? ss.getSheets()[2] : null);

      if (!settlementSheet1 && action === 'get_settlement') {
        return ContentService.createTextOutput(JSON.stringify({ 
          success: false, 
          error: '시트2를 찾을 수 없습니다.', 
          data: [],
          data2: []
        })).setMimeType(ContentService.MimeType.JSON);
      }

      var data1 = parseSettlementSheet(settlementSheet1, 'SETTLE1');
      var data2 = parseSettlementSheet(settlementSheet2, 'SETTLE2');

      if (action === 'get_settlement_2') {
        return ContentService.createTextOutput(JSON.stringify({ 
          success: true, 
          count: data2.length, 
          data: data2 
        })).setMimeType(ContentService.MimeType.JSON);
      }

      return ContentService.createTextOutput(JSON.stringify({ 
        success: true, 
        count: data1.length, 
        data: data1,
        count2: data2.length,
        data2: data2
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // -------------------------------------------------------------
    // [2] 신청자 명단 조회 (시트1 - 관리자 인증 토큰 필수)
    // URL 파라미터 예: ?action=admin_get_all&token=2099
    // -------------------------------------------------------------
    if (token !== '2099' && token !== '1aaf97e300d50bacc554c8c27a1b9687dde34e6754b8de3759dd0ab844477e37' && token !== 'c0dbfc724e52834b6e511470ce22619bfdc84e7240c5e7b57bf10bbcd1cf4ee8') {
      return ContentService.createTextOutput(JSON.stringify({ 
        success: false, 
        error: 'Unauthorized: 유효한 관리자 인증 토큰이 필요합니다.',
        data: [] 
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var applicantSheet = ss.getSheetByName('시트1') || 
                         ss.getSheetByName('신청자명단') || 
                         ss.getSheetByName('Sheet1') || 
                         ss.getSheets()[0];

    var rows = applicantSheet.getDataRange().getValues();
    if (rows.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify({ 
        success: true, 
        count: 0, 
        data: [] 
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    var headers = rows[0].map(function(h) { return String(h).trim(); });
    var data = rows.slice(1).filter(function(r) {
      return String(r[0] || '').trim() !== ''; // 이름 빈칸 제외
    }).map(function(row, idx) {
      var item = { id: idx + 1 };
      headers.forEach(function(h, cIdx) {
        item[h] = row[cIdx];
      });
      return item;
    });

    return ContentService.createTextOutput(JSON.stringify({ 
      success: true, 
      count: data.length, 
      data: data 
    })).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ 
      success: false, 
      error: err.toString(), 
      data: [] 
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * ==============================================================================
 * [운영진 1회성 유틸리티] 기본 아바타 코드(1-1-1-1-1-1 등) 성별 맞춤 완전 균등 랜덤 배정
 * ==============================================================================
 * 사용법: Apps Script 상단 함수 선택 드롭다운에서 'randomizeDefaultAvatars' 선택 후 [실행] 클릭
 * 대상: 유중재, 박해진, 박태양, 심희진, 김윤경 (조배치 0 = 남자, 조배치 1 = 여자)
 */
function randomizeDefaultAvatars() {
  var TARGET_NAMES = ['유중재', '박해진', '박태양', '심희진', '김윤경'];
  var MALE_HAIRS = [1, 3, 5, 7, 9, 11];
  var FEMALE_HAIRS = [2, 4, 6, 8, 10, 12];

  var STAGE_NAMES = [
    ['말랑 찹쌀모찌형', '포근 복숭아볼형', '동글 아기고양이형', '통통 다람쥐볼형', '순둥 강아지형', '사랑스런 달걀형', '몽글 솜사탕형', '단정한 도토리형'],
    ['포근 멍뭉 덮머', '몽글 단발 보브', '훈훈 가름마 애즈펌', '구름 웨이브 여신롱', '복슬 멍뭉 베이비펌', '동글 똥머리(번)', '깔끔 리젠트 숏컷', '복슬 푸들 히피펌', '밤톨 귀염 크롭컷', '양갈래 땋은머리', '문예부 감성 리프컷', '사랑스런 반묶음'],
    ['초롱초롱 밤하늘눈', '다정한 반달 눈웃음', '순둥 강아지 눈망울', '새침 아기고양이눈', '윙크 장난꾸러기', '콩알 똘망이 눈', '몽글 꿈꾸는 속눈썹', '해피 스마일 아치눈'],
    ['복숭아 동글 볼터치', '색연필 사선 홍조', '방울코 & 눈밑 매력점', '말괄량이 주근깨 볼', '하트 뿅뿅 발그레', '귀여운 코 반창고', '솜사탕 핑크 무드', '살구빛 수채 볼터치'],
    ['방긋 다정한 미소', '귀염 뽀짝 고양이입(:3)', '해맑은 반달 함박웃음', '장난꾸러기 메롱(:P)', '오물오물 도토리입', '새침 삐죽 귀염입', '설레는 피치 스마일', '와구와구 행복웃음'],
    ['동글 해리포터 안경', '긱시크 라운드 뿔테', '화가풍 체크 베레모', '귀염 하트&클로버 핀', '레트로 헤드폰', '포근 겨울 털귀마개', '단정한 리본 머리띠', '꾸밈 없음 (깔끔)'],
    ['프레피 니트 & 리본타이', '포근 떡볶이 더플코트', '아가일 체크 가디건', '단정한 세일러 가디건', '폭신한 겨울 체크머플러', '체크 블레이저 & 타이', '동글 피터팬카라 니트', '수학여행 도트 파자마'],
    ['꼭 안은 인생 애장서', '따뜻한 라떼 머그컵', '아기 치즈고양이와 독서', '김 모락모락 겨울 붕어빵', '다꾸 볼펜 & 스프링수첩', '반짝 별빛 & 클로버 무드', '새학기 브이(V) 포즈', '러블리 하트 & 음표 두들']
  ];

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('시트1') || ss.getSheetByName('신청자명단') || ss.getSheetByName('Sheet1') || ss.getSheets()[0];
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return;

  var headers = values[0].map(function(h) { return String(h).trim(); });
  var nameCol = headers.indexOf('이름') !== -1 ? headers.indexOf('이름') : 0;
  var seatCol = headers.indexOf('조배치') !== -1 ? headers.indexOf('조배치') : 6;
  var codeCol = headers.indexOf('아바타코드') !== -1 ? headers.indexOf('아바타코드') : 10;
  var recipeCol = headers.indexOf('아바타코디요약') !== -1 ? headers.indexOf('아바타코디요약') : 11;

  var updatedCount = 0;

  for (var i = 1; i < values.length; i++) {
    var name = String(values[i][nameCol] || '').trim();
    if (TARGET_NAMES.indexOf(name) === -1) continue;

    var currentCode = String(values[i][codeCol] || '').trim();
    var parts = currentCode ? currentCode.split('-') : [];
    var isDefaultCode = currentCode === '' || parts.every(function(p) { return p.trim() === '1'; });
    if (!isDefaultCode) continue;

    var seatVal = String(values[i][seatCol] !== undefined ? values[i][seatCol] : '').trim();
    var hairCode;
    if (seatVal === '0') {
      hairCode = MALE_HAIRS[Math.floor(Math.random() * MALE_HAIRS.length)];
    } else if (seatVal === '1') {
      hairCode = FEMALE_HAIRS[Math.floor(Math.random() * FEMALE_HAIRS.length)];
    } else {
      hairCode = Math.floor(Math.random() * 12) + 1;
    }

    var rand8 = function() { return Math.floor(Math.random() * 8) + 1; };
    var indices1Based = [
      rand8(),  // 1. 얼굴
      hairCode, // 2. 헤어 (성별 맞춤)
      rand8(),  // 3. 눈
      rand8(),  // 4. 코/볼
      rand8(),  // 5. 입
      rand8(),  // 6. 안경/모자
      rand8(),  // 7. 의상
      rand8()   // 8. 소품
    ];

    var newCode = indices1Based.join('-');
    var newRecipe = indices1Based.map(function(val, idx) {
      return STAGE_NAMES[idx][val - 1] || '미정';
    }).join(' · ');

    sheet.getRange(i + 1, codeCol + 1).setValue(newCode);
    sheet.getRange(i + 1, recipeCol + 1).setValue(newRecipe);
    updatedCount++;

    Logger.log('[업데이트] ' + name + ' (조배치=' + seatVal + ') : ' + currentCode + ' -> ' + newCode);
  }

  Logger.log('총 ' + updatedCount + '명의 아바타가 랜덤 배정되었습니다.');
}

