(define-constant ERR_INVALID_HASH u1000)
(define-constant ERR_ALREADY_EXISTS u1001)
(define-constant ERR_NOT_PAID u1002)
(define-constant ERR_ALREADY_VERIFIED u1003)
(define-constant ERR_INVALID_TITLE u1004)
(define-constant ERR_INVALID_DESCRIPTION u1005)
(define-constant ERR_INVALID_LANGUAGE u1006)
(define-constant ERR_INVALID_TAGS u1007)
(define-constant ERR_NOT_OWNER u1008)
(define-constant ERR_INVALID_STATUS u1009)
(define-constant ERR_VOTE_ONGOING u1010)
(define-constant ERR_INSUFFICIENT_FUNDS u1011)
(define-constant ERR_INVALID_AMOUNT u1012)
(define-constant ERR_MAX_TAGS_EXCEEDED u1013)
(define-constant ERR_MIN_TAGS_REQUIRED u1014)
(define-constant ERR_DUPLICATE_TAG u1015)
(define-constant ERR_INVALID_TIMESTAMP u1016)
(define-constant ERR_ENTRY_NOT_FOUND u1017)
(define-constant ERR_INVALID_CALLER u1018)
(define-constant ERR_AUTHORITY_NOT_SET u1019)
(define-constant ERR_INVALID_AUTHORITY u1020)
(define-constant ERR_MAX_ENTRIES_EXCEEDED u1021)
(define-constant ERR_INVALID_METADATA u1022)
(define-constant ERR_UPDATE_NOT_ALLOWED u1023)
(define-constant ERR_INVALID_UPDATE_PARAM u1024)
(define-constant ERR_PENDING_UPDATE u1025)
(define-constant ERR_VOTE_THRESHOLD_NOT_MET u1026)
(define-constant ERR_INVALID_VOTE u1027)
(define-constant ERR_ALREADY_VOTED u1028)
(define-constant ERR_VOTE_EXPIRED u1029)
(define-constant ERR_INVALID_CURATOR u1030)

(define-data-var next-entry-id uint u0)
(define-data-var max-entries uint u100000)
(define-data-var submission-fee uint u1)
(define-data-var authority-contract (optional principal) none)
(define-data-var vote-duration uint u144)
(define-data-var min-votes-required uint u3)
(define-data-var max-tags-per-entry uint u10)
(define-data-var min-tags-per-entry uint u1)

(define-map folklore-entries 
  { entry-id: uint }
  {
    hash: (string-ascii 64),
    owner: principal,
    title: (string-ascii 100),
    description: (string-ascii 500),
    language: (string-ascii 10),
    cultural-tags: (list 10 (string-ascii 20)),
    timestamp: uint,
    status: (string-ascii 20),
    votes-for: uint,
    votes-against: uint,
    total-staked: uint,
    vote-start: uint,
    vote-end: uint
  })

(define-map submission-fees 
  { entry-id: uint }
  { paid: bool, amount: uint })

(define-map entry-updates 
  { entry-id: uint }
  {
    new-title: (string-ascii 100),
    new-description: (string-ascii 500),
    new-tags: (list 10 (string-ascii 20)),
    update-timestamp: uint,
    updater: principal,
    status: (string-ascii 20)
  })

(define-map voter-records
  { entry-id: uint, voter: principal }
  { vote: bool, stake: uint })

(define-read-only (get-entry (id uint))
  (map-get? folklore-entries {entry-id: id}))

(define-read-only (get-entry-update (id uint))
  (map-get? entry-updates {entry-id: id}))

(define-read-only (get-submission-fee (id uint))
  (map-get? submission-fees {entry-id: id}))

(define-read-only (get-voter-record (id uint) (voter principal))
  (map-get? voter-records {entry-id: id, voter: voter}))

(define-read-only (get-dashboard-stats)
  {
    total-entries: (var-get next-entry-id),
    pending: u0,
    approved: u0,
    rejected: u0
  })

(define-private (validate-hash (hash (string-ascii 64)))
  (if (is-eq (len hash) u64)
      (ok true)
      (err ERR_INVALID_HASH)))

(define-private (validate-title (title (string-ascii 100)))
  (if (and (> (len title) u0) (<= (len title) u100))
      (ok true)
      (err ERR_INVALID_TITLE)))

(define-private (validate-description (desc (string-ascii 500)))
  (if (and (> (len desc) u0) (<= (len desc) u500))
      (ok true)
      (err ERR_INVALID_DESCRIPTION)))

(define-private (validate-language (lang (string-ascii 10)))
  (if (and (> (len lang) u0) (<= (len lang) u10))
      (ok true)
      (err ERR_INVALID_LANGUAGE)))

(define-private (validate-tags (tags (list 10 (string-ascii 20))))
  (let ((tag-len (len tags)))
    (if (and (>= tag-len (var-get min-tags-per-entry)) (<= tag-len (var-get max-tags-per-entry)))
        (ok true)
        (err ERR_INVALID_TAGS))))

(define-private (validate-amount (amount uint))
  (if (> amount u0)
      (ok true)
      (err ERR_INVALID_AMOUNT)))

(define-private (validate-status (status (string-ascii 20)))
  (if (or (is-eq status "pending") (is-eq status "approved") (is-eq status "rejected"))
      (ok true)
      (err ERR_INVALID_STATUS)))

(define-private (validate-caller (caller principal))
  (if (not (is-eq caller 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR_INVALID_CALLER)))

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-caller contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set authority-contract (some contract-principal))
    (ok true)))

(define-public (set-submission-fee (new-fee uint))
  (begin
    (try! (validate-amount new-fee))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set submission-fee new-fee)
    (ok true)))

(define-public (set-vote-duration (new-duration uint))
  (begin
    (try! (validate-amount new-duration))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set vote-duration new-duration)
    (ok true)))

(define-public (set-min-votes-required (new-min uint))
  (begin
    (try! (validate-amount new-min))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (var-set min-votes-required new-min)
    (ok true)))

(define-public (submit-folklore 
    (entry-hash (string-ascii 64))
    (title (string-ascii 100))
    (description (string-ascii 500))
    (language (string-ascii 10))
    (cultural-tags (list 10 (string-ascii 20))))
  (let (
    (entry-id (var-get next-entry-id))
    (submitter tx-sender)
    (current-time block-height)
    (fee (var-get submission-fee))
  )
    (asserts! (< entry-id (var-get max-entries)) (err ERR_MAX_ENTRIES_EXCEEDED))
    (try! (validate-hash entry-hash))
    (try! (validate-title title))
    (try! (validate-description description))
    (try! (validate-language language))
    (try! (validate-tags cultural-tags))
    (asserts! (is-none (map-get? folklore-entries {entry-id: entry-id})) (err ERR_ALREADY_EXISTS))
    (try! (contract-call? .folklore-token transfer fee submitter (as-contract tx-sender) none))
    (map-set folklore-entries 
      {entry-id: entry-id}
      {
        hash: entry-hash,
        owner: submitter,
        title: title,
        description: description,
        language: language,
        cultural-tags: cultural-tags,
        timestamp: current-time,
        status: "pending",
        votes-for: u0,
        votes-against: u0,
        total-staked: u0,
        vote-start: current-time,
        vote-end: (+ current-time (var-get vote-duration))
      })
    (map-set submission-fees {entry-id: entry-id} {paid: true, amount: fee})
    (try! (contract-call? .verification-voting start-verification-vote entry-id))
    (var-set next-entry-id (+ entry-id u1))
    (print { event: "folklore-submitted", id: entry-id })
    (ok entry-id)))

(define-public (vote-on-entry (entry-id uint) (approve bool) (stake-amount uint))
  (let ((entry (unwrap! (map-get? folklore-entries {entry-id: entry-id}) (err ERR_ENTRY_NOT_FOUND))))
    (asserts! (is-eq (get status entry) "pending") (err ERR_INVALID_STATUS))
    (asserts! (>= block-height (get vote-start entry)) (err ERR_VOTE_ONGOING))
    (asserts! (<= block-height (get vote-end entry)) (err ERR_VOTE_EXPIRED))
    (asserts! (is-none (map-get? voter-records {entry-id: entry-id, voter: tx-sender})) (err ERR_ALREADY_VOTED))
    (try! (validate-amount stake-amount))
    (try! (contract-call? .curator-staking stake stake-amount))
    (map-set voter-records {entry-id: entry-id, voter: tx-sender} {vote: approve, stake: stake-amount})
    (map-set folklore-entries {entry-id: entry-id}
      (merge entry {
        votes-for: (if approve (+ (get votes-for entry) u1) (get votes-for entry)),
        votes-against: (if approve (get votes-against entry) (+ (get votes-against entry) u1)),
        total-staked: (+ (get total-staked entry) stake-amount)
      }))
    (print { event: "vote-cast", id: entry-id, approve: approve })
    (ok true)))

(define-public (finalize-verification (entry-id uint))
  (let ((entry (unwrap! (map-get? folklore-entries {entry-id: entry-id}) (err ERR_ENTRY_NOT_FOUND))))
    (asserts! (> block-height (get vote-end entry)) (err ERR_VOTE_ONGOING))
    (asserts! (is-eq (get status entry) "pending") (err ERR_ALREADY_VERIFIED))
    (let ((approved (>= (get votes-for entry) (var-get min-votes-required))))
      (if approved
        (begin
          (map-set folklore-entries {entry-id: entry-id} (merge entry {status: "approved"}))
          (try! (contract-call? .reward-distributor distribute-folklore-rewards entry-id (get owner entry)))
          (try! (contract-call? .nft-certificates mint-certificate entry-id (get owner entry)))
          (try! (contract-call? .preservation-fund deposit-funds entry-id))
          (print { event: "entry-approved", id: entry-id })
          (ok true))
        (begin
          (map-set folklore-entries {entry-id: entry-id} (merge entry {status: "rejected"}))
          (let ((fee-record (unwrap! (map-get? submission-fees {entry-id: entry-id}) (err ERR_NOT_PAID))))
            (try! (contract-call? .folklore-token transfer (get amount fee-record) (as-contract tx-sender) (get owner entry) none)))
          (print { event: "entry-rejected", id: entry-id })
          (ok false))))))

(define-public (request-update 
    (entry-id uint)
    (new-title (string-ascii 100))
    (new-description (string-ascii 500))
    (new-tags (list 10 (string-ascii 20))))
  (let ((entry (unwrap! (map-get? folklore-entries {entry-id: entry-id}) (err ERR_ENTRY_NOT_FOUND))))
    (asserts! (is-eq (get owner entry) tx-sender) (err ERR_NOT_OWNER))
    (asserts! (is-eq (get status entry) "approved") (err ERR_UPDATE_NOT_ALLOWED))
    (try! (validate-title new-title))
    (try! (validate-description new-description))
    (try! (validate-tags new-tags))
    (asserts! (is-none (map-get? entry-updates {entry-id: entry-id})) (err ERR_PENDING_UPDATE))
    (map-set entry-updates {entry-id: entry-id}
      {
        new-title: new-title,
        new-description: new-description,
        new-tags: new-tags,
        update-timestamp: block-height,
        updater: tx-sender,
        status: "pending"
      })
    (print { event: "update-requested", id: entry-id })
    (ok true)))

(define-public (approve-update (entry-id uint))
  (let ((update (unwrap! (map-get? entry-updates {entry-id: entry-id}) (err ERR_ENTRY_NOT_FOUND)))
        (entry (unwrap! (map-get? folklore-entries {entry-id: entry-id}) (err ERR_ENTRY_NOT_FOUND))))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (asserts! (is-eq (get status update) "pending") (err ERR_INVALID_STATUS))
    (map-set folklore-entries {entry-id: entry-id}
      (merge entry {
        title: (get new-title update),
        description: (get new-description update),
        cultural-tags: (get new-tags update),
        timestamp: block-height
      }))
    (map-delete entry-updates {entry-id: entry-id})
    (print { event: "update-approved", id: entry-id })
    (ok true)))

(define-public (reject-update (entry-id uint))
  (let ((update (unwrap! (map-get? entry-updates {entry-id: entry-id}) (err ERR_ENTRY_NOT_FOUND))))
    (asserts! (is-some (var-get authority-contract)) (err ERR_AUTHORITY_NOT_SET))
    (asserts! (is-eq (get status update) "pending") (err ERR_INVALID_STATUS))
    (map-delete entry-updates {entry-id: entry-id})
    (print { event: "update-rejected", id: entry-id })
    (ok true)))