import { useState, useCallback } from 'react'
import { useApiFetcher } from '@/lib/api'
import { Match } from '@/lib/api-types'

export function useDownloadMatches() {
    const fetcher = useApiFetcher()
    const [downloading, setDownloading] = useState(false)

    const downloadAllMatches = useCallback(async (fileName: string) => {
        setDownloading(true)
        try {
            const allMatches: Match[] = []
            const pageSize = 10
            let pageIndex = 0
            let totalMatches = Infinity

            while (allMatches.length < totalMatches) {
                const res = await fetcher('GET /v1/matches', { page: pageIndex, size: pageSize })
                if (!res.ok) throw new Error(res.data.message)
                allMatches.push(...res.data)

                const headerTotal = res.headers.get('total')
                if (headerTotal) totalMatches = parseInt(headerTotal, 10)
                pageIndex++
            }

            if (allMatches.length === 0) {
                alert('No matches to download')
                return
            }

            const csvRows = allMatches.map(match => {
                const startDateObj = new Date(match.startDate)
                const endDateObj = new Date(match.endDate)

                const startDateFriendly = startDateObj.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })

                const startTimeFriendly = startDateObj.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                })

                const endTimeFriendly = endDateObj.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                })

                const players = match.teams.flatMap(team => team.players)
                const playersCount = players.length

                return {
                    'Match ID': match.matchId,
                    Sport: match.sport,
                    Date: startDateFriendly,
                    'Start Time': startTimeFriendly,
                    'End Time': endTimeFriendly,
                    'Players Count': playersCount,
                }
            })

            const headers = Object.keys(csvRows[0]).join(',')
            const csvContent = [
                headers,
                ...csvRows.map(row => Object.values(row).map(v => `"${v}"`).join(',')),
            ].join('\n')

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = fileName
            a.click()
            URL.revokeObjectURL(url)
        } finally {
            setDownloading(false)
        }
    }, [fetcher])

    return { downloadAllMatches, downloading }
}